import "../Bar.css";
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { FiMenu, FiX } from "react-icons/fi";
import { useAuth } from "../context/useAuth.js";
import MovieSearch from "./MovieSearch.jsx";

const SAVED_PATHS = ["/saved", "/favourite", "/watchlist"];

export default function Navbar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isSavedRoute = SAVED_PATHS.includes(pathname);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuButtonRef = useRef(null);

  useEffect(() => {
    if (!isMenuOpen) return undefined;

    function handleEscape(event) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isMenuOpen]);

  function closeMenuAfterNavigation() {
    if (isMenuOpen) menuButtonRef.current?.focus();
    setIsMenuOpen(false);
  }

  return (
    <header className="gn-08-frame">
      <div className={`gn-08-bar${isMenuOpen ? " is-menu-open" : ""}`}>
        <NavLink className="gn-08-brand" to="/" onClick={closeMenuAfterNavigation}>
          CineVerse
        </NavLink>

        <nav id="primary-navigation" aria-label="Primary">
          <ul>
            <li>
              <NavLink to="/" end onClick={closeMenuAfterNavigation}>
                Home
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/saved"
                className={() => (isSavedRoute ? "active" : "")}
                onClick={closeMenuAfterNavigation}
              >
                Saved
              </NavLink>
            </li>
            <li>
              <NavLink to="/recommendations" onClick={closeMenuAfterNavigation}>Find your Type</NavLink>
            </li>
            <li>
              <NavLink to="/assistant" onClick={closeMenuAfterNavigation}>AI Assistant</NavLink>
            </li>
          </ul>
        </nav>

        <div className="gn-08-actions">
          <MovieSearch className="movie-search--navbar" onNavigate={closeMenuAfterNavigation} />

          <NavLink
            className={({ isActive }) =>
              `gn-08-profile-btn ${isActive ? "active" : ""}`
            }
            to={user ? "/profile" : "/auth"}
            aria-label={user ? "View Profile" : "Sign in"}
            onClick={closeMenuAfterNavigation}
          >
            <span className="gn-08-profile-avatar" aria-hidden="true">
              {user?.name?.charAt(0).toUpperCase() || "?"}
            </span>
            <span className="gn-08-profile-label">{user ? "Profile" : "Sign in"}</span>
          </NavLink>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          className="gn-08-menu-toggle"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls="primary-navigation"
          onClick={() => setIsMenuOpen((open) => !open)}
        >
          {isMenuOpen ? <FiX aria-hidden="true" /> : <FiMenu aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}
