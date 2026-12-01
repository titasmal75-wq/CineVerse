import { useState } from "react";
import { Link } from "react-router-dom";
import { FiStar, FiHeart, FiBookmark, FiGift } from "react-icons/fi";
import { getPosterUrl } from "../rest api layer/movieApi";
import { useSavedMovies } from "../context/useSavedMovies.js";
import "./MovieCard.css";

export default function MovieCard({ movie, onToggleFavorite }) {
  const [imgError, setImgError] = useState(false);
  const { isInList, toggleListItem } = useSavedMovies();

  if (!movie) return null;

  const movieId = movie.movieId ?? movie.id;
  const liked = isInList("favourites", movieId);
  const savedForLater = isInList("watchlist", movieId);
  const onWishlist = isInList("wishlist", movieId);

  const poster =
    imgError || !movie.poster_path
      ? "https://via.placeholder.com/500x750/0c0a16/c084fc?text=No+Poster"
      : getPosterUrl(movie.poster_path);

  const year = movie.release_date
    ? String(movie.release_date).slice(0, 4)
    : movie.release_year
    ? String(Math.round(Number(movie.release_year)))
    : "";
  const rating = movie.vote_average ? Number(movie.vote_average).toFixed(1) : "NR";

  const handleToggle = async (e, listKey) => {
    e.preventDefault();
    e.stopPropagation();
    const nextState = await toggleListItem(listKey, movie);
    if (listKey === "favourites") {
      onToggleFavorite?.(movie, nextState);
    }
  };

  return (
    <article className="mc">
      <Link to={`/movie/${movieId}`} className="mc__link">

        {/* Poster */}
        <div className="mc__poster-wrap">
          <img
            className="mc__poster"
            src={poster}
            alt={movie.title}
            loading="lazy"
            onError={() => setImgError(true)}
          />

          {/* Hover overlay with overview */}
          <div className="mc__overlay">
            <p className="mc__overview">
              {movie.overview
                ? movie.overview.length > 110
                  ? movie.overview.slice(0, 110) + "…"
                  : movie.overview
                : "No overview available."}
            </p>
          </div>

          {/* Fav button */}
          <button
            type="button"
            className={`mc__fav ${liked ? "is-liked" : ""}`}
            onClick={(e) => handleToggle(e, "favourites")}
            aria-label={liked ? `Remove ${movie.title} from favourites` : `Add ${movie.title} to favourites`}
            aria-pressed={liked}
            title={liked ? "Remove from favourites" : "Add to favourites"}
          >
            <FiHeart />
          </button>

          {/* Watchlist button */}
          <button
            type="button"
            className={`mc__watchlist ${savedForLater ? "is-saved" : ""}`}
            onClick={(e) => handleToggle(e, "watchlist")}
            aria-label={savedForLater ? `Remove ${movie.title} from watchlist` : `Add ${movie.title} to watchlist`}
            aria-pressed={savedForLater}
            title={savedForLater ? "Remove from watchlist" : "Add to watchlist"}
          >
            <FiBookmark />
          </button>

          {/* Wishlist button */}
          <button
            type="button"
            className={`mc__wishlist ${onWishlist ? "is-wished" : ""}`}
            onClick={(e) => handleToggle(e, "wishlist")}
            aria-label={onWishlist ? `Remove ${movie.title} from wishlist` : `Add ${movie.title} to wishlist`}
            aria-pressed={onWishlist}
            title={onWishlist ? "Remove from wishlist" : "Add to wishlist"}
          >
            <FiGift />
          </button>

          {/* Rating pill */}
          <div className="mc__rating">
            <FiStar />
            <span>{rating}</span>
          </div>
        </div>

        {/* Info */}
        <div className="mc__info">
          <h3 className="mc__title">{movie.title}</h3>
          <span className="mc__year">{year}</span>
        </div>
      </Link>
    </article>
  );
}
