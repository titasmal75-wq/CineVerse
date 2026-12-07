# CineVerse AI API

The FastAPI service provides the movie recommendation endpoints and the CineMate AI assistant.

## Setup

From the `ml part` directory, install the Python dependencies:

```powershell
python -m pip install -r requirements.txt
```

Set `NVIDIA_API_KEY` in `ml part/.env` to your NVIDIA API key. The service also accepts the existing misspelled `NIVIDIA_API` variable for compatibility. Optionally set `NVIDIA_MODEL` to select an available NVIDIA model.

Start the API from the `ml part` directory:

```powershell
python -m uvicorn api:app --app-dir fastapi --reload --port 8000
```

The frontend connects to `http://localhost:8000` by default. Override this with `VITE_ML_API_URL` in the frontend environment if needed. The assistant endpoint is `POST /assistant/chat`.
