import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FiSearch, FiTrash2, FiFilm, FiZap } from "react-icons/fi";
import { useAuth } from "../context/useAuth.js";
import MovieCard from "./MovieCard";
import "../pages/Favourite.css";

export default function CollectionShell({
  eyebrow,
  title,
  subtitle,
  pillIcon: PillIcon,
  pillVariant = "default",
  items,
  isLoading,
  error,
  onClear,
  tabs = null,
  activeTab = null,
  onTabChange = null,
  emptyTitle,
  emptyMessage,
  searchPlaceholder = "Filter saved movies...",
  guestBannerText = "You are browsing as a guest. Sign in to sync your lists across devices."
}) {
  const { user } = useAuth();
  const [filterText, setFilterText] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredItems = useMemo(() => {
    const query = filterText.trim().toLowerCase();
    if (!query) return items;
    return items.filter((movie) => movie.title?.toLowerCase().includes(query));
  }, [items, filterText]);

  const handleClear = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3500);
      return;
    }
    setConfirmClear(false);
    await onClear();
  };

  return (
    <main className="fav-page">
      <header className="fav-header">
        <div>
          <p className="fav-eyebrow">{eyebrow}</p>
          <div className="fav-title-row">
            <h1>{title}</h1>
            <span className={`fav-count-pill fav-count-pill--${pillVariant}`}>
              {PillIcon && <PillIcon size={13} />}
              {items.length} {items.length === 1 ? "movie" : "movies"}
            </span>
          </div>
          <p className="fav-subtitle">{subtitle}</p>
        </div>

        {items.length > 0 && (
          <div className="fav-toolbar">
            <div className="fav-search-wrap">
              <FiSearch className="fav-search-icon" size={15} />
              <input
                type="search"
                className="fav-search"
                placeholder={searchPlaceholder}
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                aria-label={searchPlaceholder}
              />
            </div>

            <button
              type="button"
              className="fav-clear-btn"
              onClick={handleClear}
            >
              <FiTrash2 size={14} />
              {confirmClear ? "Click again to confirm" : "Clear all"}
            </button>
          </div>
        )}
      </header>

      {tabs && tabs.length > 0 && (
        <div className="fav-tabs" role="tablist" aria-label="Saved movie lists">
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`fav-tab ${isSelected ? "is-active" : ""}`}
                onClick={() => onTabChange?.(tab.id)}
              >
                {TabIcon && <TabIcon size={14} />}
                <span>{tab.label}</span>
                <span className="fav-tab-count">{tab.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {!user && (
        <div className="fav-sync-banner">
          <p>{guestBannerText}</p>
          <Link to="/auth" className="fav-sync-link">
            Sign in / Join
          </Link>
        </div>
      )}

      {error && (
        <div className="fav-error-banner" role="alert">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="fav-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="fav-skeleton" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <section className="fav-empty">
          <div className={`fav-empty-icon fav-empty-icon--${pillVariant}`} aria-hidden="true">
            {PillIcon && <PillIcon />}
          </div>
          <h2>{emptyTitle}</h2>
          <p>{emptyMessage}</p>
          <div className="fav-empty-actions">
            <Link to="/" className="fav-btn-primary">
              <FiFilm size={15} /> Browse Movies
            </Link>
            <Link to="/recommendations" className="fav-btn-secondary">
              <FiZap size={15} /> Find Your Type
            </Link>
          </div>
        </section>
      ) : filteredItems.length === 0 ? (
        <section className="fav-empty">
          <h2>No matches for &quot;{filterText}&quot;</h2>
          <p>Try searching for another title in this collection.</p>
        </section>
      ) : (
        <section className="fav-grid" aria-label={title}>
          {filteredItems.map((movie) => (
            <MovieCard key={movie.movieId ?? movie.id} movie={movie} />
          ))}
        </section>
      )}
    </main>
  );
}
