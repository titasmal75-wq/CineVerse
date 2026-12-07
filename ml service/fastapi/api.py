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
    allow_origins=["*"],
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
    title:       str
    release_year: Optional[float]
    genres:      Optional[str]
    vote_average: Optional[float]
    final_score: Optional[float] = None
    quality_score: Optional[float] = None


@app.get("/")
def root():
    return {"status": "ok", "message": "Movie Recommendation API is running"}


@app.get("/health")
def health():
    return {"status": "healthy"}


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
def recommend(req: RecommendRequest):
    recommender = get_recommender()
    try:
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    if results.empty:
        return []

    return results.where(results.notna(), other=None).to_dict(orient="records")


@app.get("/movies/search")
def search_movies(q: str, limit: int = 20):
    """Search movies by title."""
    recommender = get_recommender()
    matches = recommender.movies[
        recommender.movies["title"].str.contains(q, case=False, na=False)
    ][["title", "release_year", "genres", "vote_average"]].head(limit)
    return matches.to_dict(orient="records")


@app.get("/genres")
def list_genres():
    """Return all unique genres."""
    recommender = get_recommender()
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
