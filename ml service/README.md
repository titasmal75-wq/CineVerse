# CineVerse ML Service

The ML service is a FastAPI application that provides content-based movie recommendations and the CineMate AI assistant.

## Technology

- FastAPI and Uvicorn
- Pandas
- scikit-learn
- joblib
- NVIDIA-compatible OpenAI-style chat API

## Prerequisites

- Python 3
- TMDB 5000 Movie Dataset CSV files for model training
- An NVIDIA API key for the CineMate assistant

## Setup

```powershell
cd "ml service"
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

Create `ml service/.env`:

```dotenv
NVIDIA_API_KEY=your_nvidia_api_key
NVIDIA_MODEL=nvidia/nemotron-3-nano-omni-30b-a3b-reasoning
# Set one TMDB credential for recommendation fallback:
TMDB_ACCESS_TOKEN=your_tmdb_v4_read_access_token
# Alternatively, use a TMDB v3 API key:
# TMDB_API_KEY=your_tmdb_v3_api_key
# Optional:
# NVIDIA_API_BASE_URL=https://integrate.api.nvidia.com/v1/chat/completions
```

The service also checks `NIVIDIA_API` for backward compatibility.
TMDB credentials are read only by the backend ML service and must not be added
to frontend environment variables.

## Train the recommender

Place the dataset files in `ml service/data/`:

- `tmdb_5000_movies.csv`
- `tmdb_5000_credits.csv`

Then run:

```powershell
cd Recommadation_Pipeline
python train.py
```

Training creates processed data and model artifacts under
`Recommadation_Pipeline/artifacts/`. The API runs the local recommender first.
It returns up to 10 valid ML results, fills missing results with TMDB Discover,
and uses TMDB Popular if Discover does not provide enough candidates. TMDB
fallback requires one of the credentials above; if TMDB is unavailable, any
valid ML results are still returned.

## Run

From the `ml service` directory:

```powershell
python -m uvicorn api:app --app-dir fastapi --reload --port 8000
```

Open API documentation at:

- Swagger UI: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

The frontend uses `VITE_ML_API_URL` and defaults to `http://localhost:8000`.

## Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/` | Service status |
| `GET` | `/health` | Health check |
| `POST` | `/recommend` | Ranked movie recommendations |
| `GET` | `/movies/search?q=<title>&limit=20` | Search the local recommendation catalog |
| `GET` | `/genres` | List available genres |
| `POST` | `/assistant/chat` | CineMate AI chat |

The `/recommend` endpoint accepts genres, cast, director, keywords, language,
minimum year, minimum rating, and strict matching. Responses contain no more
than 10 movies and mark each result with `source: "ml"` or `source: "tmdb"`.
