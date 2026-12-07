"""
Simple Movie Recommendation Training Pipeline
Run: python train.py
Trains the model and saves artifacts locally.
"""

import os
import ast
import pandas as pd
from sklearn.feature_extraction.text import CountVectorizer
import joblib

# ── Paths ────────────────────────────────────────────────────────────────────
BASE_DIR    = os.path.dirname(os.path.abspath(__file__))
DATA_DIR    = os.path.join(BASE_DIR, "..", "data")
ARTIFACTS   = os.path.join(BASE_DIR, "artifacts")

MOVIES_PATH  = os.path.join(DATA_DIR, "tmdb_5000_movies.csv")
CREDITS_PATH = os.path.join(DATA_DIR, "tmdb_5000_credits.csv")

PROCESSED_PATH  = os.path.join(ARTIFACTS, "processed_movies.csv")
VECTORIZER_PATH = os.path.join(ARTIFACTS, "count_vectorizer.pkl")
MATRIX_PATH     = os.path.join(ARTIFACTS, "count_matrix.pkl")

os.makedirs(ARTIFACTS, exist_ok=True)

# ── Helpers ──────────────────────────────────────────────────────────────────
def safe_parse(val):
    try:
        return ast.literal_eval(val)
    except Exception:
        return []

def extract_names(val, top=None):
    items = safe_parse(val)
    names = [i["name"] for i in items if isinstance(i, dict) and "name" in i]
    return names[:top] if top else names

def extract_director(val):
    crew = safe_parse(val)
    for member in crew:
        if isinstance(member, dict) and member.get("job") == "Director":
            return [member["name"]]
    return []

def clean_tokens(items):
    return [str(i).lower().replace(" ", "").replace("-", "") for i in items]

# ── Step 1: Load & Merge ─────────────────────────────────────────────────────
print("[1/4] Loading data...")
movies  = pd.read_csv(MOVIES_PATH)
credits = pd.read_csv(CREDITS_PATH)

credits.rename(columns={"movie_id": "id"}, inplace=True)
# Drop duplicate 'title' from credits before merging
credits.drop(columns=["title"], inplace=True, errors="ignore")
df = movies.merge(credits, on="id")
df = df[["id", "title", "genres", "keywords", "overview",
         "cast", "crew", "release_date", "vote_average", "vote_count"]]
df.dropna(inplace=True)

# ── Step 2: Preprocess ───────────────────────────────────────────────────────
print("[2/4] Preprocessing...")
df["genres_list"]   = df["genres"].apply(lambda x: extract_names(x))
df["keywords_list"] = df["keywords"].apply(lambda x: extract_names(x))
df["cast_list"]     = df["cast"].apply(lambda x: extract_names(x, top=5))
df["director_list"] = df["crew"].apply(extract_director)
df["release_year"]  = pd.to_datetime(df["release_date"], errors="coerce").dt.year

# Bayesian quality score
C  = df["vote_average"].mean()
m  = df["vote_count"].quantile(0.70)
df["quality_score"] = (
    (df["vote_count"] / (df["vote_count"] + m)) * df["vote_average"]
    + (m / (df["vote_count"] + m)) * C
)

def build_tags(row):
    parts = (
        clean_tokens(row["genres_list"]) * 2
        + clean_tokens(row["keywords_list"])
        + clean_tokens(row["cast_list"])
        + clean_tokens(row["director_list"]) * 2
        + [w.lower() for w in str(row["overview"]).split()]
    )
    return " ".join(parts)

df["tags"] = df.apply(build_tags, axis=1)


df.to_csv(PROCESSED_PATH, index=False)
print(f"   Saved processed_movies.csv  ({len(df)} movies)")

#
vectorizer   = CountVectorizer(max_features=5000, stop_words="english")
count_matrix = vectorizer.fit_transform(df["tags"])

joblib.dump(vectorizer,   VECTORIZER_PATH)
joblib.dump(count_matrix, MATRIX_PATH)
print(f"   Saved count_vectorizer.pkl  ({os.path.getsize(VECTORIZER_PATH)//1024} KB)")
print(f"   Saved count_matrix.pkl      ({os.path.getsize(MATRIX_PATH)//1024} KB)")


print("[4/4] Sanity check...")
from sklearn.metrics.pairwise import cosine_similarity
query_vec  = vectorizer.transform(["action adventure"])
sim_scores = cosine_similarity(query_vec, count_matrix).flatten()
top5       = df.iloc[sim_scores.argsort()[::-1][:5]]["title"].tolist()
print(f"   Top-5 for 'action adventure': {top5}")

print("\n✅ Training complete! Artifacts saved to:", ARTIFACTS)
