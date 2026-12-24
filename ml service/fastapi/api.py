"""
Movie Recommendation API — FastAPI
Run: uvicorn api:app --reload --port 8000
"""

import ast
import json
import logging
import math
import os
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional, Set

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pandas import isna
from pydantic import BaseModel, Field, field_validator
import uvicorn


BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(Path(BASE_DIR) / ".env")
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from Recommadation_Pipeline.recommender import MovieRecommender
from services.tmdb_service import TMDBServiceError, tmdb_get


logger = logging.getLogger(__name__)
MAX_RECOMMENDATIONS = 10
TMDB_MAX_PAGES = 10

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


_recommender: Optional[MovieRecommender] = None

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
    language:   Optional[str]       = Field(default=None, max_length=16)
    min_year:   Optional[int]       = None
    min_rating: Optional[float]     = None
    strict:     Optional[bool]      = False
    top_n:      Optional[int]       = 10

    @field_validator("language")
    @classmethod
    def normalize_language(cls, value: Optional[str]) -> Optional[str]:
        if value is None or not value.strip():
            return None

        language_aliases = {
            "arabic": "ar",
            "chinese": "zh",
            "english": "en",
            "french": "fr",
            "german": "de",
            "hindi": "hi",
            "italian": "it",
            "japanese": "ja",
            "korean": "ko",
            "portuguese": "pt",
            "russian": "ru",
            "spanish": "es",
        }
        language = language_aliases.get(value.strip().casefold(), value.strip())
        language = language.replace("_", "-")
        parts = language.split("-", 1)
        if len(parts) == 1 and len(parts[0]) == 2:
            regions = {
                "ar": "SA",
                "de": "DE",
                "en": "US",
                "es": "ES",
                "fr": "FR",
                "hi": "IN",
                "it": "IT",
                "ja": "JP",
                "ko": "KR",
                "pt": "BR",
                "ru": "RU",
                "zh": "CN",
            }
            language = f"{parts[0].lower()}-{regions.get(parts[0].lower(), 'US')}"
        elif len(parts) == 2:
            language = f"{parts[0].lower()}-{parts[1].upper()}"

        if not re.fullmatch(r"[a-z]{2}-[A-Z]{2}", language):
            raise ValueError("language must be a language name or a code such as en-US.")
        return language


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)


class AssistantChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(min_length=1, max_length=20)


class AssistantChatResponse(BaseModel):
    reply: str


class Movie(BaseModel):
    id: int
    title:       str
    release_year: Optional[float] = None
    release_date: Optional[str] = None
    genres:      Optional[str] = None
    genre_ids: List[int] = Field(default_factory=list)
    overview: Optional[str] = None
    vote_average: Optional[float] = None
    final_score: Optional[float] = None
    quality_score: Optional[float] = None
    poster_path: Optional[str] = None
    original_language: Optional[str] = None
    source: Literal["ml", "tmdb"]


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
TMDB_GENRE_NAMES = {genre_id: name for name, genre_id in TMDB_GENRE_IDS.items()}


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


def _positive_movie_id(value: Any) -> Optional[int]:
    if value is None or isinstance(value, bool):
        return None
    try:
        numeric_id = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    if not math.isfinite(numeric_id) or not numeric_id.is_integer() or numeric_id <= 0:
        return None
    return int(numeric_id)


def _optional_float(value: Any) -> Optional[float]:
    if value is None:
        return None
    try:
        if isna(value):
            return None
        number = float(value)
    except (TypeError, ValueError, OverflowError):
        return None
    return number if math.isfinite(number) else None


def _optional_text(value: Any) -> Optional[str]:
    if value is None:
        return None
    try:
        if isna(value):
            return None
    except (TypeError, ValueError):
        return None
    text = str(value).strip()
    return text or None


def _genre_ids_from_ml(record: Dict[str, Any]) -> List[int]:
    raw_ids = record.get("genre_ids")
    if isinstance(raw_ids, (list, tuple)):
        return [
            genre_id
            for value in raw_ids
            if (genre_id := _positive_movie_id(value)) is not None
        ]

    raw_genres = _optional_text(record.get("genres"))
    if not raw_genres:
        return []
    try:
        genres = json.loads(raw_genres)
    except (TypeError, ValueError):
        try:
            genres = ast.literal_eval(raw_genres)
        except (SyntaxError, ValueError):
            return []
    if not isinstance(genres, list):
        return []
    return [
        genre_id
        for item in genres
        if isinstance(item, dict)
        and (genre_id := _positive_movie_id(item.get("id"))) is not None
    ]


def _normalize_ml_movie(record: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    movie_id = _positive_movie_id(record.get("id"))
    title = _optional_text(record.get("title"))
    if movie_id is None or title is None:
        return None

    return {
        "id": movie_id,
        "title": title,
        "release_year": _optional_float(record.get("release_year")),
        "release_date": _optional_text(record.get("release_date")),
        "genres": _optional_text(record.get("genres")),
        "genre_ids": _genre_ids_from_ml(record),
        "overview": _optional_text(record.get("overview")),
        "vote_average": _optional_float(record.get("vote_average")),
        "final_score": _optional_float(record.get("final_score")),
        "quality_score": _optional_float(record.get("quality_score")),
        "poster_path": _optional_text(record.get("poster_path")),
        "original_language": _optional_text(record.get("original_language")),
        "source": "ml",
    }


def _normalize_ml_results(
    results: Any,
    catalog: Any = None,
) -> List[Dict[str, Any]]:
    if getattr(results, "empty", False):
        return []
    if hasattr(results, "to_dict"):
        records = results.to_dict(orient="records")
    elif isinstance(results, list):
        records = results
    else:
        raise TypeError("The recommender returned an unsupported result type.")

    catalog_by_id = {}
    if hasattr(catalog, "to_dict"):
        for catalog_record in catalog.to_dict(orient="records"):
            if not isinstance(catalog_record, dict):
                continue
            catalog_id = _positive_movie_id(catalog_record.get("id"))
            if catalog_id is not None:
                catalog_by_id.setdefault(catalog_id, catalog_record)

    movies = []
    seen: Set[int] = set()
    for record in records:
        if not isinstance(record, dict):
            continue
        record = dict(record)
        movie_id = _positive_movie_id(record.get("id"))
        metadata = catalog_by_id.get(movie_id, {})
        for field in ("release_date", "poster_path", "original_language"):
            if _optional_text(record.get(field)) is None:
                record[field] = metadata.get(field)
        movie = _normalize_ml_movie(record)
        if movie and movie["id"] not in seen:
            seen.add(movie["id"])
            movies.append(movie)
    return movies


def _normalize_tmdb_movie(record: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    movie_id = _positive_movie_id(record.get("id"))
    title = _optional_text(record.get("title"))
    if movie_id is None or title is None:
        return None

    raw_genre_ids = record.get("genre_ids")
    if not isinstance(raw_genre_ids, (list, tuple)):
        raw_genre_ids = []
    genre_ids = [
        genre_id
        for value in raw_genre_ids
        if (genre_id := _positive_movie_id(value)) is not None
    ]
    release_date = _optional_text(record.get("release_date"))
    release_year = None
    if release_date and re.match(r"^\d{4}", release_date):
        release_year = float(release_date[:4])
    vote_average = _optional_float(record.get("vote_average"))
    popularity = _optional_float(record.get("popularity"))
    return {
        "id": movie_id,
        "title": title,
        "release_year": release_year,
        "release_date": release_date,
        "genres": ", ".join(
            TMDB_GENRE_NAMES[genre_id]
            for genre_id in genre_ids
            if genre_id in TMDB_GENRE_NAMES
        ) or None,
        "genre_ids": genre_ids,
        "overview": _optional_text(record.get("overview")),
        "vote_average": vote_average,
        "final_score": vote_average / 10 if vote_average is not None else None,
        "quality_score": popularity / 1000 if popularity is not None else None,
        "poster_path": _optional_text(record.get("poster_path")),
        "original_language": _optional_text(record.get("original_language")),
        "source": "tmdb",
    }


def _tmdb_genre_ids(genres: Optional[List[str]]) -> List[int]:
    ids = []
    for genre in genres or []:
        value = genre.strip()
        if value.isdigit():
            genre_id = _positive_movie_id(value)
            if genre_id in TMDB_GENRE_NAMES:
                ids.append(genre_id)
        else:
            genre_id = next(
                (
                    candidate_id
                    for name, candidate_id in TMDB_GENRE_IDS.items()
                    if name.casefold() == value.casefold()
                ),
                None,
            )
            if genre_id is not None:
                ids.append(genre_id)
    return list(dict.fromkeys(ids))


async def _resolve_tmdb_ids(
    values: Optional[List[str]],
    endpoint: str,
    result_name: str,
) -> List[int]:
    resolved_ids = []
    seen_values = set()
    for value in values or []:
        query = value.strip()
        if not query or query.casefold() in seen_values:
            continue
        seen_values.add(query.casefold())
        payload = await tmdb_get(endpoint, {"query": query, "page": 1})
        results = payload.get("results", [])
        if not isinstance(results, list):
            continue
        match = next(
            (
                item
                for item in results
                if isinstance(item, dict)
                and str(item.get(result_name, "")).casefold() == query.casefold()
            ),
            results[0] if results and isinstance(results[0], dict) else None,
        )
        if match:
            result_id = _positive_movie_id(match.get("id"))
            if result_id is not None:
                resolved_ids.append(result_id)
    return list(dict.fromkeys(resolved_ids))


async def _discover_params(req: RecommendRequest) -> Dict[str, Any]:
    params: Dict[str, Any] = {
        "sort_by": "popularity.desc",
        "include_adult": "false",
    }
    genre_ids = _tmdb_genre_ids(req.genres)
    separator = "," if req.strict else "|"
    if genre_ids:
        params["with_genres"] = separator.join(map(str, genre_ids))
    if req.cast:
        cast_ids = await _resolve_tmdb_ids(req.cast, "/search/person", "name")
        if cast_ids:
            params["with_cast"] = separator.join(map(str, cast_ids))
    if req.director:
        director_ids = await _resolve_tmdb_ids(
            [req.director], "/search/person", "name"
        )
        if director_ids:
            params["with_crew"] = ",".join(map(str, director_ids))
    if req.keywords:
        keyword_ids = await _resolve_tmdb_ids(
            req.keywords, "/search/keyword", "name"
        )
        if keyword_ids:
            params["with_keywords"] = separator.join(map(str, keyword_ids))
    if req.min_year is not None:
        params["primary_release_date.gte"] = f"{req.min_year}-01-01"
    if req.min_rating is not None:
        params["vote_average.gte"] = req.min_rating
    if req.language:
        params["language"] = req.language
        params["with_original_language"] = req.language.split("-", 1)[0]
    return params


def _matches_basic_preferences(
    movie: Dict[str, Any],
    req: RecommendRequest,
) -> bool:
    genre_ids = _tmdb_genre_ids(req.genres)
    movie_genres = set(movie["genre_ids"])
    if genre_ids and (
        not movie_genres
        or (
            not set(genre_ids).issubset(movie_genres)
            if req.strict
            else not set(genre_ids).intersection(movie_genres)
        )
    ):
        return False

    if req.min_year is not None and (
        movie["release_year"] is None or movie["release_year"] < req.min_year
    ):
        return False
    if req.min_rating is not None and (
        movie["vote_average"] is None or movie["vote_average"] < req.min_rating
    ):
        return False
    if req.language and movie["original_language"] != req.language.split("-", 1)[0]:
        return False
    return True


async def _fetch_tmdb_pages(
    endpoint: str,
    params: Dict[str, Any],
    req: RecommendRequest,
    existing_ids: Set[int],
    needed: int,
    filter_preferences: bool,
) -> List[Dict[str, Any]]:
    movies = []
    seen = set(existing_ids)
    for page in range(1, TMDB_MAX_PAGES + 1):
        payload = await tmdb_get(endpoint, {**params, "page": page})
        items = payload.get("results", [])
        if isinstance(items, list):
            for item in items:
                if not isinstance(item, dict):
                    continue
                movie = _normalize_tmdb_movie(item)
                if (
                    movie is None
                    or movie["id"] in seen
                    or (
                        filter_preferences
                        and not _matches_basic_preferences(movie, req)
                    )
                ):
                    continue
                seen.add(movie["id"])
                movies.append(movie)
                if len(movies) >= needed:
                    break
        total_pages = _positive_movie_id(payload.get("total_pages")) or page
        if len(movies) >= needed or page >= total_pages:
            break
    return movies


async def _fetch_discover_movies(
    req: RecommendRequest,
    existing_ids: Set[int],
    needed: int,
) -> List[Dict[str, Any]]:
    params = await _discover_params(req)
    return await _fetch_tmdb_pages(
        "/discover/movie",
        params,
        req,
        existing_ids,
        needed,
        filter_preferences=True,
    )


async def _fetch_popular_movies(
    req: RecommendRequest,
    existing_ids: Set[int],
    needed: int,
) -> List[Dict[str, Any]]:
    params = {"language": req.language or "en-US"}
    return await _fetch_tmdb_pages(
        "/movie/popular",
        params,
        req,
        existing_ids,
        needed,
        filter_preferences=True,
    )


def _merge_unique_movies(
    *groups: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    merged = []
    seen: Set[int] = set()
    for group in groups:
        for movie in group:
            movie_id = movie["id"]
            if movie_id not in seen:
                seen.add(movie_id)
                merged.append(movie)
    return merged[:MAX_RECOMMENDATIONS]


def _tmdb_failure(error: TMDBServiceError, ml_failed: bool) -> HTTPException:
    detail = str(error)
    if ml_failed:
        detail = f"The ML recommender is unavailable. {detail}"
    headers = {"Retry-After": error.retry_after} if error.retry_after else None
    return HTTPException(
        status_code=error.client_status_code,
        detail=detail,
        headers=headers,
    )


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
    ml_failed = False
    try:
        recommender = get_recommender()
        results = recommender.recommend(
            genres=req.genres,
            cast=req.cast,
            director=req.director,
            keywords=req.keywords,
            min_year=req.min_year,
            min_rating=req.min_rating,
            strict=bool(req.strict),
            top_n=MAX_RECOMMENDATIONS,
        )
        ml_movies = _normalize_ml_results(
            results,
            getattr(recommender, "movies", None),
        )
    except Exception:
        logger.exception("ML recommendation failed; attempting TMDB fallback.")
        ml_failed = True
        ml_movies = []

    if len(ml_movies) >= MAX_RECOMMENDATIONS:
        return ml_movies[:MAX_RECOMMENDATIONS]

    movies = list(ml_movies)
    seen_ids = {movie["id"] for movie in movies}
    failures = []

    try:
        discovered = await _fetch_discover_movies(
            req,
            seen_ids,
            MAX_RECOMMENDATIONS - len(movies),
        )
        movies = _merge_unique_movies(movies, discovered)
        seen_ids = {movie["id"] for movie in movies}
    except TMDBServiceError as exc:
        logger.warning("TMDB Discover failed: %s", exc)
        failures.append(exc)

    if len(movies) < MAX_RECOMMENDATIONS:
        try:
            popular = await _fetch_popular_movies(
                req,
                seen_ids,
                MAX_RECOMMENDATIONS - len(movies),
            )
            movies = _merge_unique_movies(movies, popular)
        except TMDBServiceError as exc:
            logger.warning("TMDB Popular fallback failed: %s", exc)
            failures.append(exc)

    if movies:
        return movies[:MAX_RECOMMENDATIONS]
    if failures:
        raise _tmdb_failure(failures[-1], ml_failed) from failures[-1]
    if ml_failed:
        raise HTTPException(
            status_code=503,
            detail=(
                "The ML recommender failed and TMDB returned no recommendations."
            ),
        )
    return []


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
