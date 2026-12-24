import asyncio
import sys
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch


ML_SERVICE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ML_SERVICE_DIR / "fastapi"))

import api
from services import tmdb_service
from services.tmdb_service import TMDBServiceError
from fastapi.testclient import TestClient


class FakeResults:
    def __init__(self, rows):
        self.rows = rows
        self.empty = not rows

    def to_dict(self, orient):
        if orient != "records":
            raise AssertionError("Expected record-oriented data.")
        return self.rows


class FakeRecommender:
    def __init__(self, rows):
        self.rows = rows
        self.kwargs = None

    def recommend(self, **kwargs):
        self.kwargs = kwargs
        return FakeResults(self.rows)


def ml_movie(movie_id):
    return {
        "id": movie_id,
        "title": f"ML Movie {movie_id}",
        "release_year": 2020,
        "genres": '[{"id": 28, "name": "Action"}]',
        "overview": "An ML recommendation.",
        "vote_average": 7.0,
        "final_score": 0.8,
        "quality_score": 0.7,
    }


def tmdb_movie(movie_id, original_language="en"):
    return {
        "id": movie_id,
        "title": f"TMDB Movie {movie_id}",
        "overview": "A TMDB movie.",
        "release_date": "2020-06-15",
        "genre_ids": [28],
        "vote_average": 7.5,
        "popularity": 100,
        "poster_path": f"/poster-{movie_id}.jpg",
        "original_language": original_language,
    }


class RecommendationFallbackTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(api.app)

    def test_sufficient_ml_results_skip_tmdb_and_cap_at_ten(self):
        recommender = FakeRecommender([ml_movie(movie_id) for movie_id in range(1, 13)])
        recommender.movies = FakeResults(
            [
                {
                    "id": 1,
                    "release_date": "2010-07-16",
                    "poster_path": "/inception.jpg",
                    "original_language": "en",
                }
            ]
        )
        with (
            patch.object(api, "get_recommender", return_value=recommender),
            patch.object(api, "tmdb_get", new=AsyncMock()) as tmdb_get,
        ):
            response = self.client.post("/recommend", json={"top_n": 30})

        self.assertEqual(response.status_code, 200)
        movies = response.json()
        self.assertEqual(len(movies), 10)
        self.assertTrue(all(movie["source"] == "ml" for movie in movies))
        self.assertEqual(recommender.kwargs["top_n"], 10)
        self.assertEqual(movies[0]["release_date"], "2010-07-16")
        self.assertEqual(movies[0]["poster_path"], "/inception.jpg")
        tmdb_get.assert_not_awaited()

    def test_partial_ml_uses_discover_ids_and_deduplicates(self):
        recommender = FakeRecommender([ml_movie(1), ml_movie(2)])

        async def fake_tmdb_get(endpoint, params=None):
            if endpoint == "/search/person":
                return {"results": [{"id": 101, "name": "Tom Hanks"}]}
            if endpoint == "/search/keyword":
                return {"results": [{"id": 202, "name": "time travel"}]}
            if endpoint == "/discover/movie":
                page_results = (
                    [tmdb_movie(2, "fr"), tmdb_movie(3, "fr"), tmdb_movie(4, "fr")]
                    if params["page"] == 1
                    else [
                        tmdb_movie(movie_id, "fr")
                        for movie_id in range(5, 11)
                    ]
                )
                return {
                    "total_pages": 2,
                    "results": page_results,
                }
            self.fail(f"Unexpected TMDB endpoint: {endpoint}")

        with (
            patch.object(api, "get_recommender", return_value=recommender),
            patch.object(api, "tmdb_get", new=AsyncMock(side_effect=fake_tmdb_get)) as tmdb_get,
        ):
            response = self.client.post(
                "/recommend",
                json={
                    "genres": ["Action"],
                    "cast": ["Tom Hanks"],
                    "keywords": ["time travel"],
                    "language": "fr-FR",
                    "min_year": 1990,
                    "min_rating": 6.5,
                },
            )

        self.assertEqual(response.status_code, 200)
        movies = response.json()
        self.assertEqual(len(movies), 10)
        self.assertEqual(len({movie["id"] for movie in movies}), 10)
        self.assertEqual([movie["source"] for movie in movies[:2]], ["ml", "ml"])
        self.assertTrue(all(movie["source"] == "tmdb" for movie in movies[2:]))
        self.assertEqual(movies[2]["poster_path"], "/poster-3.jpg")
        self.assertEqual(movies[2]["release_date"], "2020-06-15")
        discover_call = next(
            call for call in tmdb_get.await_args_list
            if call.args[0] == "/discover/movie"
        )
        discover_params = discover_call.args[1]
        self.assertEqual(discover_params["with_genres"], "28")
        self.assertEqual(discover_params["with_cast"], "101")
        self.assertEqual(discover_params["with_keywords"], "202")
        self.assertEqual(discover_params["with_original_language"], "fr")
        self.assertEqual(discover_params["primary_release_date.gte"], "1990-01-01")
        self.assertEqual(discover_params["vote_average.gte"], 6.5)
        discover_pages = [
            call.args[1]["page"]
            for call in tmdb_get.await_args_list
            if call.args[0] == "/discover/movie"
        ]
        self.assertEqual(discover_pages, [1, 2])
        self.assertFalse(any(call.args[0] == "/movie/popular" for call in tmdb_get.await_args_list))

    def test_discover_shortfall_uses_popular_and_deduplicates(self):
        recommender = FakeRecommender([])

        async def fake_tmdb_get(endpoint, params=None):
            if endpoint == "/discover/movie":
                return {
                    "total_pages": 1,
                    "results": [tmdb_movie(100), tmdb_movie(101)],
                }
            if endpoint == "/movie/popular":
                return {
                    "total_pages": 1,
                    "results": [
                        tmdb_movie(movie_id)
                        for movie_id in range(101, 110)
                    ],
                }
            self.fail(f"Unexpected TMDB endpoint: {endpoint}")

        with (
            patch.object(api, "get_recommender", return_value=recommender),
            patch.object(api, "tmdb_get", new=AsyncMock(side_effect=fake_tmdb_get)),
        ):
            response = self.client.post("/recommend", json={})

        self.assertEqual(response.status_code, 200)
        movies = response.json()
        self.assertEqual(len(movies), 10)
        self.assertEqual(len({movie["id"] for movie in movies}), 10)
        self.assertEqual(movies[0]["id"], 100)
        self.assertEqual(movies[-1]["id"], 109)
        self.assertTrue(all(movie["source"] == "tmdb" for movie in movies))

    def test_unavailable_model_uses_tmdb_discover(self):
        async def fake_tmdb_get(endpoint, params=None):
            if endpoint == "/discover/movie":
                return {
                    "total_pages": 1,
                    "results": [tmdb_movie(movie_id) for movie_id in range(1, 11)],
                }
            self.fail(f"Unexpected TMDB endpoint: {endpoint}")

        with (
            patch.object(
                api,
                "get_recommender",
                side_effect=FileNotFoundError("Model artifacts are missing."),
            ),
            patch.object(api, "tmdb_get", new=AsyncMock(side_effect=fake_tmdb_get)),
        ):
            response = self.client.post("/recommend", json={})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 10)
        self.assertTrue(all(movie["source"] == "tmdb" for movie in response.json()))

    def test_tmdb_failure_returns_available_ml_movies(self):
        recommender = FakeRecommender([ml_movie(1)])

        with (
            patch.object(api, "get_recommender", return_value=recommender),
            patch.object(
                api,
                "tmdb_get",
                new=AsyncMock(
                    side_effect=TMDBServiceError(
                        "TMDB rate limit reached (HTTP 429).",
                        status_code=429,
                        retry_after="30",
                    )
                ),
            ),
        ):
            response = self.client.post("/recommend", json={})

        self.assertEqual(response.status_code, 200)
        self.assertEqual([movie["id"] for movie in response.json()], [1])
        self.assertEqual(response.json()[0]["source"], "ml")

    def test_both_sources_failing_returns_meaningful_error(self):
        recommender = FakeRecommender([])

        with (
            patch.object(api, "get_recommender", return_value=recommender),
            patch.object(
                api,
                "tmdb_get",
                new=AsyncMock(
                    side_effect=TMDBServiceError(
                        "TMDB rejected the configured credentials (HTTP 401).",
                        status_code=401,
                    )
                ),
            ),
        ):
            response = self.client.post("/recommend", json={})

        self.assertEqual(response.status_code, 502)
        self.assertIn("HTTP 401", response.json()["detail"])

    def test_tmdb_get_caches_successful_responses(self):
        tmdb_service._response_cache.clear()
        request = AsyncMock(return_value={"results": [{"id": 1}]})
        with (
            patch.object(tmdb_service, "TMDB_ACCESS_TOKEN", "test-token"),
            patch.object(tmdb_service, "TMDB_API_KEY", None),
            patch.object(tmdb_service, "_request_tmdb_json", request),
        ):
            first = asyncio.run(tmdb_service.tmdb_get("/discover/movie", {"page": 1}))
            first["results"].clear()
            second = asyncio.run(tmdb_service.tmdb_get("/discover/movie", {"page": 1}))

        self.assertEqual(second, {"results": [{"id": 1}]})
        request.assert_awaited_once()
        tmdb_service._response_cache.clear()

    def test_tmdb_http_errors_are_classified(self):
        class FakeResponse:
            def __init__(self, status_code):
                self.status_code = status_code
                self.headers = {"Retry-After": "30"} if status_code == 429 else {}

        class FakeClient:
            def __init__(self, response):
                self.response = response

            async def __aenter__(self):
                return self

            async def __aexit__(self, exc_type, exc, traceback):
                return False

            async def get(self, *args, **kwargs):
                return self.response

        for status_code, expected_client_status in ((401, 502), (429, 503), (503, 503)):
            with self.subTest(status_code=status_code):
                fake_client = FakeClient(FakeResponse(status_code))
                with patch.object(
                    tmdb_service.httpx,
                    "AsyncClient",
                    return_value=fake_client,
                ):
                    with self.assertRaises(TMDBServiceError) as error:
                        asyncio.run(
                            tmdb_service._request_tmdb_json(
                                "https://api.themoviedb.org/3/discover/movie",
                                {},
                                {},
                            )
                        )

                self.assertEqual(error.exception.client_status_code, expected_client_status)
                if status_code == 429:
                    self.assertEqual(error.exception.retry_after, "30")


if __name__ == "__main__":
    unittest.main()
