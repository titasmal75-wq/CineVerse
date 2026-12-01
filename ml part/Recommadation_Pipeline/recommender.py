"""
Movie Recommender — Inference Engine
Loads trained artifacts from local artifacts/ folder and runs predictions.
"""

import os
import joblib
import pandas as pd
from sklearn.metrics.pairwise import cosine_similarity


CURRENT_DIR     = os.path.dirname(os.path.abspath(__file__))
ARTIFACTS_DIR   = os.path.join(CURRENT_DIR, "artifacts")

PROCESSED_PATH  = os.path.join(ARTIFACTS_DIR, "processed_movies.csv")
VECTORIZER_PATH = os.path.join(ARTIFACTS_DIR, "count_vectorizer.pkl")
MATRIX_PATH     = os.path.join(ARTIFACTS_DIR, "count_matrix.pkl")


def clean_tokens(items):
    return [str(i).lower().replace(" ", "").replace("-", "") for i in items if i is not None]


class MovieRecommender:
    def __init__(self):
        if not (os.path.exists(PROCESSED_PATH) and
                os.path.exists(VECTORIZER_PATH) and
                os.path.exists(MATRIX_PATH)):
            raise FileNotFoundError(
                "Model artifacts not found. Please run `python train.py` first."
            )

        print("[INFO] Loading model artifacts from disk...")
        self.movies       = pd.read_csv(PROCESSED_PATH)
        self.vectorizer   = joblib.load(VECTORIZER_PATH)
        self.count_matrix = joblib.load(MATRIX_PATH)
        print("[INFO] Model loaded. Ready for predictions.")

    def recommend(
        self,
        genres=None,
        cast=None,
        director=None,
        keywords=None,
        min_year=None,
        min_rating=None,
        similar_to_title=None,
        strict=False,
        top_n=10
    ):
        candidates = self.movies.copy()

       
        if min_year is not None:
            candidates = candidates[candidates["release_year"] >= min_year]
        if min_rating is not None:
            candidates = candidates[candidates["vote_average"] >= min_rating]

        
        if strict:
            if genres:
                for g in clean_tokens(genres):
                    candidates = candidates[
                        candidates["genres_list"].astype(str).str.lower().str.contains(g, na=False)
                    ]
            if cast:
                for actor in clean_tokens(cast):
                    candidates = candidates[
                        candidates["cast_list"].astype(str).str.lower().str.contains(actor, na=False)
                    ]
            if director:
                dir_clean = clean_tokens([director])[0]
                candidates = candidates[
                    candidates["director_list"].astype(str).str.lower().str.contains(dir_clean, na=False)
                ]

        if candidates.empty:
            return pd.DataFrame(columns=[
                "id", "title", "release_year", "genres", "overview",
                "vote_average", "vote_count", "similarity", "final_score",
                "quality_score", "director_list", "cast_list"
            ])

       
        if similar_to_title and similar_to_title.strip():
            clean_title = similar_to_title.strip().lower()
            matches = self.movies[self.movies["title"].str.lower() == clean_title]
            if matches.empty:
                matches = self.movies[self.movies["title"].str.lower().str.contains(clean_title, na=False)]
            
            if not matches.empty:
                ref_idx = matches.index[0]
                ref_id = matches.iloc[0]["id"]
                
                candidates = candidates[candidates["id"] != ref_id]
                if candidates.empty:
                    return pd.DataFrame()

                ref_vec = self.count_matrix[ref_idx]
                sim_scores = cosine_similarity(ref_vec, self.count_matrix[candidates.index]).flatten()

                candidates = candidates.copy()
                candidates["similarity"]  = sim_scores
                candidates["final_score"] = (0.85 * candidates["similarity"]) + (0.15 * candidates["quality_score"])

                results = candidates.sort_values("final_score", ascending=False)
                cols = [
                    "id", "title", "release_year", "genres", "overview",
                    "vote_average", "vote_count", "similarity", "final_score",
                    "quality_score", "director_list", "cast_list"
                ]
                return results[cols].head(top_n)

       
        query_tokens = (
            clean_tokens(genres or []) * 2
            + clean_tokens(cast or [])
            + clean_tokens([director] if director else []) * 2
            + clean_tokens(keywords or [])
        )

        cols = [
            "id", "title", "release_year", "genres", "overview",
            "vote_average", "vote_count", "similarity", "final_score",
            "quality_score", "director_list", "cast_list"
        ]

        
        if not query_tokens:
            candidates = candidates.copy()
            candidates["similarity"] = 1.0
            candidates["final_score"] = candidates["quality_score"]
            return candidates.sort_values("quality_score", ascending=False)[cols].head(top_n)

        query_vec  = self.vectorizer.transform([" ".join(query_tokens)])
        sim_scores = cosine_similarity(query_vec, self.count_matrix[candidates.index]).flatten()

        candidates = candidates.copy()
        candidates["similarity"]  = sim_scores
        candidates["final_score"] = (0.8 * candidates["similarity"]) + (0.2 * candidates["quality_score"])

        results = candidates[candidates["similarity"] > 0].sort_values("final_score", ascending=False)
        if results.empty:
            # fallback to highest quality score if 0 cosine matches
            return candidates.sort_values("quality_score", ascending=False)[cols].head(top_n)

        return results[cols].head(top_n)



if __name__ == "__main__":
    r    = MovieRecommender()
    recs = r.recommend(genres=["Action", "Science Fiction"], cast=["Robert Downey Jr."], top_n=5)
    print(recs[["title", "release_year", "final_score"]])
