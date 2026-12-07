import httpx

from config.config import TMDB_API_KEY , TMDB_BASE_URL


async def search_movie(query : str):

    url = f"{TMDB_BASE_URL}/search/movie"

    params = {
        "api_key" : TMDB_API_KEY ,
        "query" : query ,
        "include_adult" : False
    }

    async with httpx.AsyncClient(timeout=15) as client :

        response = await client.get(url , params= params)

        response.raise_for_status()

        data = response.json()

    movies = []

    for movie in data.get("results", [])[:5]:

        movies.append({
            "id": movie.get("id"),
            "title": movie.get("title"),
            "overview": movie.get("overview"),
            "release_date": movie.get("release_date"),
            "rating": movie.get("vote_average"),
            "poster": (
                f"https://image.tmdb.org/t/p/w500"
                f"{movie['poster_path']}"
                if movie.get("poster_path")
                else None
            )
        })

    return movies
