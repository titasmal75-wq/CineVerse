import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { FiSearch, FiX, FiStar, FiZap, FiRefreshCw, FiHeart, FiBookmark, FiGift } from "react-icons/fi";
import { mlApi } from "../rest api layer/mlApi";
import { useSavedMovies } from "../context/useSavedMovies.js";
import "./FindYourType.css";


const QUICK_GENRES = [
  "Action", "Adventure", "Animation", "Comedy", "Crime",
  "Documentary", "Drama", "Fantasy", "Horror", "Mystery",
  "Romance", "Science Fiction", "Thriller", "Western",
];

function parseCSV(raw) {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}


function MLCard({ movie }) {
  const { isInList, toggleListItem } = useSavedMovies();
  const liked = movie.id ? isInList("favourites", movie.id) : false;
  const savedForLater = movie.id ? isInList("watchlist", movie.id) : false;
  const onWishlist = movie.id ? isInList("wishlist", movie.id) : false;
  const score = movie.final_score ?? movie.quality_score ?? 0;
  const pct = Math.min(100, Math.round(score * 100));
  const genreStr = (() => {
    try {
      const parsed = JSON.parse((movie.genres || "").replace(/'/g, '"'));
      if (Array.isArray(parsed)) return parsed.map((g) => g.name).join(" · ");
    } catch {
      // Fallback to raw string if genres isn't JSON
    }
    return movie.genres || "";
  })();

  const handleListToggle = async (e, listKey) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleListItem(listKey, movie);
  };

  const cardContent = (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <p className="ml-card__title">{movie.title}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {movie.vote_average > 0 && (
            <span className="ml-card__rating">
              <FiStar size={11} />
              {Number(movie.vote_average).toFixed(1)}
            </span>
          )}
          {movie.id && (
            <>
              <button
                type="button"
                className={`ml-card__fav ${liked ? "is-liked" : ""}`}
                onClick={(e) => handleListToggle(e, "favourites")}
                aria-label={liked ? `Remove ${movie.title} from favourites` : `Add ${movie.title} to favourites`}
                aria-pressed={liked}
                title={liked ? "Remove from favourites" : "Add to favourites"}
              >
                <FiHeart size={13} />
              </button>
              <button
                type="button"
                className={`ml-card__fav ml-card__fav--watchlist ${savedForLater ? "is-saved" : ""}`}
                onClick={(e) => handleListToggle(e, "watchlist")}
                aria-label={savedForLater ? `Remove ${movie.title} from watchlist` : `Add ${movie.title} to watchlist`}
                aria-pressed={savedForLater}
                title={savedForLater ? "Remove from watchlist" : "Add to watchlist"}
              >
                <FiBookmark size={13} />
              </button>
              <button
                type="button"
                className={`ml-card__fav ml-card__fav--wishlist ${onWishlist ? "is-wished" : ""}`}
                onClick={(e) => handleListToggle(e, "wishlist")}
                aria-label={onWishlist ? `Remove ${movie.title} from wishlist` : `Add ${movie.title} to wishlist`}
                aria-pressed={onWishlist}
                title={onWishlist ? "Remove from wishlist" : "Add to wishlist"}
              >
                <FiGift size={13} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="ml-card__meta">
        <span className="ml-card__source">
          {movie.source === "tmdb" ? "TMDB" : "ML"}
        </span>
        {movie.release_year && (
          <span>{Math.round(movie.release_year)}</span>
        )}
        {genreStr && (
          <span className="ml-card__genres" title={genreStr}>
            {genreStr}
          </span>
        )}
      </div>

      {score > 0 && (
        <div className="ml-card__score">
          <div className="ml-card__score-bar-wrap">
            <div className="ml-card__score-bar" style={{ width: `${pct}%` }} />
          </div>
          <span className="ml-card__score-val">{pct}% Match</span>
        </div>
      )}
    </>
  );

  if (movie.id) {
    return (
      <Link to={`/movie/${movie.id}`} className="ml-card">
        {cardContent}
      </Link>
    );
  }

  return <div className="ml-card">{cardContent}</div>;
}


export default function FindYourType() {
  
  const [selectedGenres, setSelectedGenres] = useState([]);
  const [castInput, setCastInput]           = useState("");
  const [directorInput, setDirectorInput]   = useState("");
  const [keywordsInput, setKeywordsInput]   = useState("");
  const [language, setLanguage]             = useState("");
  const [minYear, setMinYear]               = useState(1990);
  const [minRating, setMinRating]           = useState(6);
  const [strict, setStrict]                 = useState(false);


  const [results, setResults]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const [searched, setSearched] = useState(false);
  const [apiOnline, setApiOnline] = useState(null);


  useEffect(() => {
    mlApi.health()
      .then(() => setApiOnline(true))
      .catch(() => setApiOnline(false));
  }, []);


  const toggleGenre = useCallback((g) => {
    setSelectedGenres((prev) =>
      prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]
    );
  }, []);

  const handleReset = () => {
    setSelectedGenres([]);
    setCastInput("");
    setDirectorInput("");
    setKeywordsInput("");
    setLanguage("");
    setMinYear(1990);
    setMinRating(6);
    setStrict(false);
    setResults([]);
    setSearched(false);
    setError(null);
  };

  const handleRecommend = async () => {
    setLoading(true);
    setError(null);
    setSearched(true);

    const payload = {
      genres:     selectedGenres.length ? selectedGenres : null,
      cast:       castInput.trim()      ? parseCSV(castInput)      : null,
      director:   directorInput.trim()  || null,
      keywords:   keywordsInput.trim()  ? parseCSV(keywordsInput)  : null,
      language:   language || null,
      min_year:   minYear,
      min_rating: minRating,
      strict,
    };

    try {
      const data = await mlApi.recommend(payload);
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fyt-page">

      {/* Header */}
      <div className="fyt-header">
        <h1>Find Your Type</h1>
        <p>Tell us what you love — our ML model finds movies made for you.</p>
        {apiOnline === false && (
          <div className="fyt-error" style={{ marginTop: 14, justifyContent: "center" }}>
            ⚠ ML API offline — run <code>uvicorn api:app --port 8000</code> to enable recommendations.
          </div>
        )}
      </div>


      <div className="fyt-panel">

        {/* Genre Chips */}
        <div className="fyt-field fyt-field--full">
          <label>Genres</label>
          <div className="fyt-genres">
            {QUICK_GENRES.map((g) => (
              <button
                key={g}
                className={`genre-chip ${selectedGenres.includes(g) ? "selected" : ""}`}
                onClick={() => toggleGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Cast */}
        <div className="fyt-field">
          <label>Cast (comma-separated)</label>
          <input
            className="fyt-input"
            placeholder="e.g. Tom Hanks, Scarlett Johansson"
            value={castInput}
            onChange={(e) => setCastInput(e.target.value)}
          />
        </div>

        {/* Director */}
        <div className="fyt-field">
          <label>Director</label>
          <input
            className="fyt-input"
            placeholder="e.g. Christopher Nolan"
            value={directorInput}
            onChange={(e) => setDirectorInput(e.target.value)}
          />
        </div>

        {/* Keywords */}
        <div className="fyt-field">
          <label>Keywords (comma-separated)</label>
          <input
            className="fyt-input"
            placeholder="e.g. time travel, heist, dystopia"
            value={keywordsInput}
            onChange={(e) => setKeywordsInput(e.target.value)}
          />
        </div>

        <div className="fyt-field">
          <label htmlFor="recommendation-language">Language</label>
          <select
            id="recommendation-language"
            className="fyt-input"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="">Any language</option>
            <option value="en-US">English</option>
            <option value="es-ES">Spanish</option>
            <option value="fr-FR">French</option>
            <option value="de-DE">German</option>
            <option value="hi-IN">Hindi</option>
            <option value="ja-JP">Japanese</option>
            <option value="ko-KR">Korean</option>
            <option value="pt-BR">Portuguese</option>
            <option value="zh-CN">Chinese</option>
          </select>
        </div>

        {/* Sliders */}
        <div className="fyt-row">
          <div className="fyt-slider-wrap">
            <div className="fyt-slider-label">
              <span>Min Year</span>
              <span className="fyt-slider-val">{minYear}</span>
            </div>
            <input
              type="range"
              className="fyt-slider"
              min={1960}
              max={2024}
              value={minYear}
              onChange={(e) => setMinYear(Number(e.target.value))}
            />
          </div>

          <div className="fyt-slider-wrap">
            <div className="fyt-slider-label">
              <span>Min Rating</span>
              <span className="fyt-slider-val">{minRating.toFixed(1)} ★</span>
            </div>
            <input
              type="range"
              className="fyt-slider"
              min={0}
              max={10}
              step={0.5}
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
            />
          </div>
        </div>

        {/* Strict Toggle */}
        <div className="fyt-toggle">
          <input
            type="checkbox"
            id="strict-toggle"
            checked={strict}
            onChange={(e) => setStrict(e.target.checked)}
          />
          <label htmlFor="strict-toggle">
            <span style={{ color: "rgba(240,240,255,0.75)", fontSize: 13.5 }}>
              Strict match — results must include <em>all</em> selected genres / cast
            </span>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="fyt-actions">
          <button
            className="btn-accent"
            onClick={handleRecommend}
            disabled={loading || apiOnline === false}
          >
            {loading ? (
              <><FiRefreshCw size={14} style={{ animation: "spin 1s linear infinite" }} /> Finding...</>
            ) : (
              <><FiZap size={14} /> Get Recommendations</>
            )}
          </button>

          <button className="btn-glass" onClick={handleReset} disabled={loading}>
            <FiX size={14} /> Reset
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="fyt-error">⚠ {error}</div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="fyt-skeleton-grid">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="fyt-skeleton" />
          ))}
        </div>
      )}

      {/* Results */}
      {!loading && searched && (
        <>
          <div className="fyt-results-header">
            <h2>Results</h2>
            <span className="fyt-count">{results.length} movie{results.length !== 1 ? "s" : ""} found</span>
          </div>

          <div className="fyt-grid">
            {results.length === 0 ? (
              <div className="fyt-empty">
                No movies matched your filters. Try loosening your criteria or disabling Strict mode.
              </div>
            ) : (
              results.map((movie, i) => <MLCard key={i} movie={movie} />)
            )}
          </div>
        </>
      )}

      {/* Initial empty state */}
      {!loading && !searched && (
        <div className="fyt-empty">
          <FiSearch size={36} style={{ marginBottom: 12, opacity: 0.3 }} />
          <br />
          Select your preferences above and click <strong>Get Recommendations</strong>
        </div>
      )}

    </div>
  );
}
