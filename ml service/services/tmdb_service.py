import copy
import json
import time
from collections import OrderedDict
from typing import Any, Dict, Optional, Tuple

import httpx

from config.config import (
    TMDB_ACCESS_TOKEN,
    TMDB_API_KEY,
    TMDB_BASE_URL,
)


_CACHE_TTL_SECONDS = 300
_CACHE_MAX_ENTRIES = 256
_response_cache: OrderedDict[
    Tuple[str, str], Tuple[float, Dict[str, Any]]
] = OrderedDict()


class TMDBServiceError(RuntimeError):
    def __init__(
        self,
        message: str,
        status_code: Optional[int] = None,
        retry_after: Optional[str] = None,
    ):
        super().__init__(message)
        self.status_code = status_code
        self.retry_after = retry_after

    @property
    def client_status_code(self) -> int:
        if self.status_code == 504:
            return 504
        if self.status_code == 429 or (
            self.status_code is not None and self.status_code >= 500
        ):
            return 503
        if self.status_code == 401:
            return 502
        if self.status_code is None:
            return 503
        return 502


async def _request_tmdb_json(
    url: str,
    params: Dict[str, Any],
    headers: Dict[str, str],
) -> Dict[str, Any]:
    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(12.0, connect=5.0)
        ) as client:
            response = await client.get(url, params=params, headers=headers)
    except httpx.TimeoutException as exc:
        raise TMDBServiceError(
            "TMDB request timed out.",
            status_code=504,
        ) from exc
    except httpx.RequestError as exc:
        raise TMDBServiceError("Could not reach TMDB.") from exc

    if response.status_code == 401:
        raise TMDBServiceError(
            "TMDB rejected the configured credentials (HTTP 401). "
            "Check TMDB_ACCESS_TOKEN or TMDB_API_KEY.",
            status_code=401,
        )
    if response.status_code == 429:
        retry_after = response.headers.get("Retry-After")
        message = "TMDB rate limit reached (HTTP 429)."
        if retry_after:
            message += f" Retry after {retry_after} seconds."
        raise TMDBServiceError(message, status_code=429, retry_after=retry_after)
    if response.status_code >= 500:
        raise TMDBServiceError(
            f"TMDB is temporarily unavailable (HTTP {response.status_code}).",
            status_code=response.status_code,
        )
    if response.status_code >= 400:
        raise TMDBServiceError(
            f"TMDB returned HTTP {response.status_code}.",
            status_code=response.status_code,
        )

    try:
        payload = response.json()
    except ValueError as exc:
        raise TMDBServiceError("TMDB returned an invalid JSON response.") from exc
    if not isinstance(payload, dict):
        raise TMDBServiceError("TMDB returned an invalid response.")
    return payload


async def tmdb_get(
    endpoint: str,
    params: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    access_token = (TMDB_ACCESS_TOKEN or "").strip()
    api_key = (TMDB_API_KEY or "").strip()
    if not access_token and not api_key:
        raise TMDBServiceError(
            "TMDB credentials are not configured. Set TMDB_ACCESS_TOKEN "
            "or TMDB_API_KEY in ml service/.env."
        )

    path = "/" + endpoint.lstrip("/")
    query_params = dict(params or {})
    cache_key = (path, json.dumps(query_params, sort_keys=True, default=str))
    now = time.monotonic()
    cached = _response_cache.get(cache_key)
    if cached and cached[0] > now:
        _response_cache.move_to_end(cache_key)
        return copy.deepcopy(cached[1])
    if cached:
        _response_cache.pop(cache_key, None)

    headers = {"accept": "application/json"}
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    else:
        query_params["api_key"] = api_key

    payload = await _request_tmdb_json(
        f"{TMDB_BASE_URL}{path}",
        query_params,
        headers,
    )

    now = time.monotonic()
    for key, (expires_at, _) in list(_response_cache.items()):
        if expires_at <= now:
            _response_cache.pop(key, None)
    if len(_response_cache) >= _CACHE_MAX_ENTRIES:
        _response_cache.popitem(last=False)
    _response_cache[cache_key] = (
        now + _CACHE_TTL_SECONDS,
        copy.deepcopy(payload),
    )
    return payload


async def search_movie(query: str):
    data = await tmdb_get(
        "/search/movie",
        {"query": query, "include_adult": False},
    )
    return [
        {
            "id": movie.get("id"),
            "title": movie.get("title"),
            "overview": movie.get("overview"),
            "release_date": movie.get("release_date"),
            "rating": movie.get("vote_average"),
            "poster": (
                f"https://image.tmdb.org/t/p/w500{movie['poster_path']}"
                if movie.get("poster_path")
                else None
            ),
        }
        for movie in data.get("results", [])[:5]
    ]
