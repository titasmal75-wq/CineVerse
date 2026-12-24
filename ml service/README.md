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
# Optional:
# NVIDIA_API_BASE_URL=https://integrate.api.nvidia.com/v1/chat/completions
```

The service also checks `NIVIDIA_API` for backward compatibility.

## Train the recommender

Place the dataset files in `ml service/data/`:

- `tmdb_5000_movies.csv`
- `tmdb_5000_credits.csv`

Then run:

```powershell
cd Recommadation_Pipeline
python train.py
```

Training creates processed data and model artifacts under `Recommadation_Pipeline/artifacts/`. The API requires these artifacts before recommendation endpoints can be used.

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

The `/recommend` endpoint accepts genres, cast, director, keywords, minimum year, minimum rating, strict matching, and `top_n` fields.
