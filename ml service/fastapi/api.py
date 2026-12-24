"""
Movie Recommendation API — FastAPI
Run: uvicorn api:app --reload --port 8000
"""

import os
import sys
from pathlib import Path
from typing import List, Literal, Optional

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import uvicorn


BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(Path(BASE_DIR) / ".env")
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from Recommadation_Pipeline.recommender import MovieRecommender

app = FastAPI(
    title="CineVerse AI API",
    description="Movie recommendations and AI movie assistant",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://cine-verse-ciuw.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


_recommender: MovieRecommender = None

def get_recommender() -> MovieRecommender:
    global _recommender
    if _recommender is None:
        _recommender = MovieRecommender()
    return _recommender



class RecommendRequest(BaseModel):
    genres:     Optional[List[str]] = None
    cast:       Optional[List[str]] = None
    director:   Optional[str]       = None
    keywords:   Optional[List[str]] = None
    min_year:   Optional[int]       = None
    min_rating: Optional[float]     = None
    strict:     Optional[bool]      = False
    top_n:      Optional[int]       = 10


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class AssistantChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(min_length=1, max_length=20)


class AssistantChatResponse(BaseModel):
    reply: str


class Movie(BaseModel):
    id: Optional[int] = None
    title:       str
    release_year: Optional[float]
    genres:      Optional[str]
    overview: Optional[str] = None
    vote_average: Optional[float]
    final_score: Optional[float] = None
    quality_score: Optional[float] = None


TMDB_GENRE_IDS = {
    "Action": 28,
    "Adventure": 12,
    "Animation": 16,
    "Comedy": 35,
    "Crime": 80,
    "Documentary": 99,
    "Drama": 18,
    "Family": 10751,
    "Fantasy": 14,
    "History": 36,
    "Horror": 27,
    "Music": 10402,
    "Mystery": 9648,
    "Romance": 10749,
    "Science Fiction": 878,
    "TV Movie": 10770,
    "Thriller": 53,
    "War": 10752,
    "Western": 37,
}


@app.get("/")
def root():
    return {"status": "ok", "message": "Movie Recommendation API is running"}


@app.get("/health")
def health():
    try:
        get_recommender()
        return {
            "status": "healthy",
            "recommender": "ready",
        }
    except Exception as exc:
        tmdb_key = os.getenv("TMDB_API_KEY") or os.getenv("TMDB_ACCESS_TOKEN")
        if tmdb_key:
            return {
                "status": "healthy",
                "recommender": "tmdb-fallback",
                "detail": str(exc),
            }
        raise HTTPException(
            status_code=503,
            detail={
                "status": "degraded",
                "recommender": "unavailable",
                "detail": str(exc),
            },
        )


async def tmdb_fallback(req: RecommendRequest) -> List[dict]:
    tmdb_key = (os.getenv("TMDB_API_KEY") or "").strip()
    tmdb_token = (os.getenv("TMDB_ACCESS_TOKEN") or "").strip()
    if not tmdb_key and not tmdb_token:
        raise HTTPException(
            status_code=503,
            detail="Recommendation model artifacts and TMDB credentials are unavailable.",
        )

    params = {
        "sort_by": "popularity.desc",
        "include_adult": "false",
        "page": 1,
    }
    if req.genres:
        genre_ids = [TMDB_GENRE_IDS[g] for g in req.genres if g in TMDB_GENRE_IDS]
        if genre_ids:
            params["with_genres"] = ",".join(str(genre_id) for genre_id in genre_ids)
    if req.min_year:
        params["primary_release_date.gte"] = f"{req.min_year}-01-01"
    if req.min_rating:
        params["vote_average.gte"] = req.min_rating
    if req.top_n:
        params["page"] = 1

    headers = {"accept": "application/json"}
    if tmdb_token:
        headers["Authorization"] = f"Bearer {tmdb_token}"
    else:
        params["api_key"] = tmdb_key

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.get(
                "https://api.themoviedb.org/3/discover/movie",
                headers=headers,
                params=params,
            )
            response.raise_for_status()
            items = response.json().get("results", [])
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="TMDB request timed out.") from exc
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"TMDB returned HTTP {exc.response.status_code}.",
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Could not reach TMDB.") from exc

    genre_lookup = {genre_id: name for name, genre_id in TMDB_GENRE_IDS.items()}
    return [
        {
            "id": item.get("id"),
            "title": item.get("title"),
            "release_year": (
                int(item["release_date"][:4])
                if item.get("release_date")
                else None
            ),
            "genres": ", ".join(
                genre_lookup.get(genre_id, "")
                for genre_id in item.get("genre_ids", [])
                if genre_lookup.get(genre_id)
            ),
            "overview": item.get("overview"),
            "vote_average": item.get("vote_average"),
            "quality_score": item.get("popularity", 0) / 1000,
            "final_score": item.get("vote_average", 0) / 10,
        }
        for item in items[:req.top_n or 10]
    ]


@app.post("/assistant/chat", response_model=AssistantChatResponse)
async def assistant_chat(req: AssistantChatRequest):
    api_key = os.getenv("NVIDIA_API_KEY") or os.getenv("NIVIDIA_API")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="NVIDIA API key is not configured. Set NVIDIA_API_KEY in ml part/.env.",
        )
    if req.messages[-1].role != "user":
        raise HTTPException(status_code=422, detail="The last message must be from the user.")

    model = os.getenv("NVIDIA_MODEL", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning")
    api_url = os.getenv(
        "NVIDIA_API_BASE_URL",
        "https://integrate.api.nvidia.com/v1/chat/completions",
    )
    payload = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are CineMate, CineVerse's friendly movie assistant. "
                    "Answer movie questions helpfully and concisely. Recommend films "
                    "based on the user's tastes, explain why each fits, and ask a brief "
                    "follow-up when their preferences are unclear. Do not claim to know "
                    "a film's availability on a streaming service unless the user provides "
                    "that information."
                ),
            },
            *[message.model_dump() for message in req.messages],
        ],
        "temperature": 0.7,
        "max_tokens": 700,
    }

    try:
        async with httpx.AsyncClient(timeout=45.0) as client:
            response = await client.post(
                api_url,
                headers={"Authorization": f"Bearer {api_key}"},
                json=payload,
            )
            response.raise_for_status()
    except httpx.TimeoutException as exc:
        raise HTTPException(status_code=504, detail="The AI provider timed out.") from exc
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"The AI provider returned HTTP {exc.response.status_code}.",
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Could not reach the AI provider.") from exc

    try:
        reply = response.json()["choices"][0]["message"]["content"]
    except (ValueError, KeyError, IndexError, TypeError) as exc:
        raise HTTPException(status_code=502, detail="The AI provider returned an invalid response.") from exc
    if not isinstance(reply, str) or not reply.strip():
        raise HTTPException(status_code=502, detail="The AI provider returned an empty response.")

    return AssistantChatResponse(reply=reply.strip())


@app.post("/recommend", response_model=List[Movie])
async def recommend(req: RecommendRequest):
    try:
        recommender = get_recommender()
        results = recommender.recommend(
            genres=req.genres,
            cast=req.cast,
            director=req.director,
            keywords=req.keywords,
            min_year=req.min_year,
            min_rating=req.min_rating,
            strict=req.strict,
            top_n=req.top_n,
        )
    except Exception:
        try:
            return await tmdb_fallback(req)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(
                status_code=503,
                detail="Recommendation model is unavailable and TMDB fallback failed.",
            ) from exc

    if results.empty:
        return []

    return results.where(results.notna(), other=None).to_dict(orient="records")


@app.get("/movies/search")
def search_movies(q: str, limit: int = 20):
    """Search movies by title."""
    try:
        recommender = get_recommender()
    except Exception as exc:
        tmdb_key = (os.getenv("TMDB_API_KEY") or "").strip()
        tmdb_token = (os.getenv("TMDB_ACCESS_TOKEN") or "").strip()
        if not tmdb_key and not tmdb_token:
            raise HTTPException(
                status_code=503,
                detail="Movie catalog artifacts and TMDB credentials are unavailable.",
            ) from exc

        params = {"query": q, "page": 1}
        headers = {"accept": "application/json"}
        if tmdb_token:
            headers["Authorization"] = f"Bearer {tmdb_token}"
        else:
            params["api_key"] = tmdb_key

        try:
            with httpx.Client(timeout=20.0) as client:
                response = client.get(
                    "https://api.themoviedb.org/3/search/movie",
                    headers=headers,
                    params=params,
                )
                response.raise_for_status()
        except httpx.HTTPError as search_exc:
            raise HTTPException(status_code=502, detail="Could not search TMDB.") from search_exc

        items = response.json().get("results", [])
        return [
            {
                "title": item.get("title"),
                "release_year": (
                    int(item["release_date"][:4])
                    if item.get("release_date")
                    else None
                ),
                "genres": None,
                "vote_average": item.get("vote_average"),
            }
            for item in items[:limit]
        ]

    matches = recommender.movies[
        recommender.movies["title"].str.contains(q, case=False, na=False)
    ][["title", "release_year", "genres", "vote_average"]].head(limit)
    return matches.to_dict(orient="records")


@app.get("/genres")
def list_genres():
    """Return all unique genres."""
    try:
        recommender = get_recommender()
    except Exception:
        return sorted(TMDB_GENRE_IDS)
    import ast
    genres = set()
    for val in recommender.movies["genres_list"].dropna():
        try:
            for g in ast.literal_eval(val):
                genres.add(g)
        except Exception:
            pass
    return sorted(genres)


if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8000, reload=True)
