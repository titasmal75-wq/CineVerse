import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiSearch, FiX, FiStar, FiHeart, FiBookmark } from "react-icons/fi";
import movieApi, { getPosterUrl } from "../rest api layer/movieApi";
import { useSavedMovies } from "../context/useSavedMovies.js";
import "./MovieSearch.css";

const POSTER_FALLBACK = "https://via.placeholder.com/92x138/0a0a0f/c084fc?text=No+Poster";

export default function MovieSearch({ className = "", onNavigate }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const searchRef = useRef(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const { isInList, toggleListItem } = useSavedMovies();

  useEffect(() => {
    const searchQuery = query.trim();
    let active = true;

    if (searchQuery.length < 2) {
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(async () => {
      try {
        const data = await movieApi.search(searchQuery);
        if (active) setResults(data.results || []);
      } catch {
        if (active) {
          setResults([]);
          setError("Movie search is unavailable right now.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!searchRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleGlobalKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, []);

  function openMovie(movie) {
    onNavigate?.();
    setIsOpen(false);
    setQuery("");
    setResults([]);
    navigate(`/movie/${movie.id}`);
  }

  function handleClear() {
    setQuery("");
    setResults([]);
    setError("");
    setIsLoading(false);
    inputRef.current?.focus();
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (results.length > 0) openMovie(results[0]);
  }

  async function handleToggleList(event, listKey, movie) {
    event.stopPropagation();
    await toggleListItem(listKey, movie);
  }

  const showResults = isOpen && query.trim().length >= 2;

  return (
    <div className={`movie-search ${className}`.trim()} ref={searchRef}>
      <form className="movie-search__form" onSubmit={handleSubmit} role="search">
        <FiSearch className="movie-search__icon" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(event) => {
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            setIsOpen(true);
            setResults([]);
            setError("");
            setIsLoading(nextQuery.trim().length >= 2);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search movies..."
          aria-label="Search movies"
          aria-expanded={showResults}
          aria-controls="movie-search-results"
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className="movie-search__clear"
            onClick={handleClear}
            aria-label="Clear search"
          >
            <FiX aria-hidden="true" />
          </button>
        )}
      </form>

      {showResults && (
        <div className="movie-search__dropdown" id="movie-search-results">
          {isLoading ? (
            <p className="movie-search__message" role="status">Searching movies...</p>
          ) : error ? (
            <p className="movie-search__message movie-search__message--error" role="alert">
              {error}
            </p>
          ) : results.length > 0 ? (
            <ul>
              {results.slice(0, 6).map((movie) => {
                const liked = isInList("favourites", movie.id);
                const savedForLater = isInList("watchlist", movie.id);
                return (
                  <li key={movie.id} className="movie-search__item">
                    <button
                      type="button"
                      className="movie-search__result"
                      onClick={() => openMovie(movie)}
                    >
                      <img
                        src={movie.poster_path ? getPosterUrl(movie.poster_path, "w92") : POSTER_FALLBACK}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = POSTER_FALLBACK;
                        }}
                      />
                      <span className="movie-search__meta">
                        <strong>{movie.title}</strong>
                        <small>
                          {movie.release_date?.slice(0, 4) || "TBA"}
                          {movie.vote_average > 0 && (
                            <span className="movie-search__rating">
                              <FiStar size={10} /> {Number(movie.vote_average).toFixed(1)}
                            </span>
                          )}
                        </small>
                      </span>
                    </button>

                    <div className="movie-search__actions">
                      <button
                        type="button"
                        className={`movie-search__action-btn ${liked ? "is-liked" : ""}`}
                        onClick={(event) => handleToggleList(event, "favourites", movie)}
                        aria-label={liked ? `Remove ${movie.title} from favourites` : `Add ${movie.title} to favourites`}
                        aria-pressed={liked}
                        title={liked ? "Remove from favourites" : "Add to favourites"}
                      >
                        <FiHeart size={13} />
                      </button>

                      <button
                        type="button"
                        className={`movie-search__action-btn movie-search__action-btn--watchlist ${savedForLater ? "is-saved" : ""}`}
                        onClick={(event) => handleToggleList(event, "watchlist", movie)}
                        aria-label={savedForLater ? `Remove ${movie.title} from watchlist` : `Add ${movie.title} to watchlist`}
                        aria-pressed={savedForLater}
                        title={savedForLater ? "Remove from watchlist" : "Add to watchlist"}
                      >
                        <FiBookmark size={13} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="movie-search__message" role="status">No movies found.</p>
          )}
        </div>
      )}
    </div>
  );
}
