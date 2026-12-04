import "../Bar.css";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";
import MovieSearch from "./MovieSearch.jsx";

const SAVED_PATHS = ["/saved", "/favourite", "/watchlist"];

export default function Navbar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isSavedRoute = SAVED_PATHS.includes(pathname);

  return (
    <header className="gn-08-frame">
      <div className="gn-08-bar">
        <NavLink className="gn-08-brand" to="/">
          CineVerse
        </NavLink>

        <nav aria-label="Primary">
          <ul>
            <li>
              <NavLink to="/" end>
                Home
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/saved"
                className={() => (isSavedRoute ? "active" : "")}
              >
                Saved
              </NavLink>
            </li>
            <li>
              <NavLink to="/recommendations">Find your Type</NavLink>
            </li>
            <li>
              <NavLink to="/assistant">AI Assistant</NavLink>
            </li>
          </ul>
        </nav>

        <div className="gn-08-actions">
          <MovieSearch className="movie-search--navbar" />

          <NavLink
            className={({ isActive }) =>
              `gn-08-profile-btn ${isActive ? "active" : ""}`
            }
            to={user ? "/profile" : "/auth"}
            aria-label={user ? "View Profile" : "Sign in"}
          >
            <span className="gn-08-profile-avatar" aria-hidden="true">
              {user?.name?.charAt(0).toUpperCase() || "?"}
            </span>
            <span className="gn-08-profile-label">{user ? "Profile" : "Sign in"}</span>
          </NavLink>
        </div>
      </div>
    </header>
  );
}
