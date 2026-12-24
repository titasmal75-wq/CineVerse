import os
from dotenv import load_dotenv

load_dotenv()

NIVIDIA_API = os.getenv("NIVIDIA_API")
NIVIDIA_MODEL = os.getenv("NIVIDIA_MODEL")

TMDB_API_KEY = os.getenv("TMDB_API_KEY")
TMDB_ACCESS_TOKEN = os.getenv("TMDB_ACCESS_TOKEN")
TMDB_BASE_URL = "https://api.themoviedb.org/3"

FRONTEND_URL = os.getenv(
    "FRONTEND_URL",
    "http://localhost:5173"
)