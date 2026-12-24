"""
Movie Recommendation API — FastAPI
Run: uvicorn api:app --reload --port 8000
"""

import os
import sys
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

# Allow importing from 'ml part' parent folder
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from Recommadation_Pipeline.recommender import MovieRecommender

app = FastAPI(
    title="Movie Recommendation API",
    description="Simple content-based movie recommendation engine",
    version="2.0.0"
)

app.add_middleware(
     CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://cine-verse-ciuw.vercel.app/"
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

class Movie(BaseModel):
    id:          Optional[int] = None
    title:       str
    release_year: Optional[float]
    genres:      Optional[str]
    overview:    Optional[str] = None
    vote_average: Optional[float]
    final_score: Optional[float] = None
    quality_score: Optional[float] = None


@app.get("/")
def root():
    return {"status": "ok", "message": "Movie Recommendation API is running"}


@app.get("/health")
def health():
    return {"status": "healthy"}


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
