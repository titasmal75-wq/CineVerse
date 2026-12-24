# CineVerse

CineVerse is a full-stack movie discovery application with authentication, TMDB-powered movie data, personal saved collections, content-based recommendations, and a CineMate AI assistant.

**Live website:** [Open CineVerse](https://cine-verse-ciuw.vercel.app/)

## Repository Structure

| Component | Path | Responsibility |
| --- | --- | --- |
| Frontend | `frontend/` | React and Vite user interface |
| Backend | `backend/` | Express REST API, authentication, MongoDB, and TMDB proxy |
| ML service | `ml service/` | FastAPI recommendations and NVIDIA-backed AI chat |

## Features

- Browse popular and trending movies
- Search TMDB and view movie details
- Register, log in, and refresh authenticated sessions
- Manage favourites, watchlist, and wishlist
- Generate ranked recommendations from genres, cast, director, and keywords
- Chat with CineMate for movie suggestions

## Architecture

```text
Browser
  |
  | React / Vite
  v
Express backend <-- MongoDB
  |
  +--> TMDB API

React frontend --> FastAPI ML service --> NVIDIA chat API
                              |
                              +--> Local trained movie artifacts
```

## Prerequisites

- Node.js
- npm
- MongoDB or MongoDB Atlas
- TMDB API credentials
- Python 3
- An NVIDIA API key for the optional AI assistant

## Quick Start

Run each service in a separate PowerShell terminal.

### 1. Backend

```powershell
cd backend
npm install
```

Create `backend/.env` with `MONGO_URI`, `TMDB_API_KEY` or `TMDB_ACCESS_TOKEN`, `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, and optionally `CLIENT_URL` and `PORT`.

```powershell
npm run dev
```

The backend runs at `http://localhost:5000`.

### 2. ML service

```powershell
cd "ml service"
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

Add `NVIDIA_API_KEY` to `ml service/.env`, train the recommender when required, and start the API:

```powershell
python -m uvicorn api:app --app-dir fastapi --reload --port 8000
```

The ML API runs at `http://localhost:8000`.

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Environment Variables

| Location | Variable | Purpose |
| --- | --- | --- |
| Backend | `MONGO_URI` | MongoDB connection string |
| Backend | `TMDB_API_KEY` | TMDB API key |
| Backend | `TMDB_ACCESS_TOKEN` | TMDB v4 bearer token alternative |
| Backend | `ACCESS_TOKEN_SECRET` | JWT access-token signing secret |
| Backend | `REFRESH_TOKEN_SECRET` | JWT refresh-token signing secret |
| Backend | `CLIENT_URL` | Allowed frontend origin |
| Backend | `PORT` | Backend port; defaults to `5000` |
| ML service | `NVIDIA_API_KEY` | CineMate provider API key |
| ML service | `NVIDIA_MODEL` | Optional model override |
| ML service | `NVIDIA_API_BASE_URL` | Optional provider endpoint override |
| Frontend | `VITE_API_URL` | Backend auth and collection API base |
| Frontend | `VITE_API_BASE_URL` | Backend movie API base |
| Frontend | `VITE_ML_API_URL` | FastAPI base URL |

## Deployment URLs

The current deployment configuration is:

- Frontend: [CineVerse website](https://cine-verse-ciuw.vercel.app/)
- Backend: [CineVerse backend](https://cineverse-backend-868u.onrender.com)
- ML service: [CineVerse ML API](https://cineverse-zhd7.onrender.com)

Set these production environment variables:

```dotenv
# Backend on Render
CLIENT_URL=https://cine-verse-ciuw.vercel.app

# Frontend on Vercel
VITE_API_URL=https://cineverse-backend-868u.onrender.com/api
VITE_API_BASE_URL=https://cineverse-backend-868u.onrender.com/api/movies
VITE_ML_API_URL=https://cineverse-zhd7.onrender.com
```

Do not include a trailing slash in `CLIENT_URL`. The frontend values above are normally configured in Vercel, then the frontend must be redeployed after environment-variable changes.

## Component Documentation

- [Frontend README](frontend/README.md)
- [Backend README](backend/Readme.md)
- [ML Service README](ml%20service/README.md)

## License

This project is licensed under the [MIT License](LICENSE).
