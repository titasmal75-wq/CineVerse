import "./Profile.css";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";
import { useSavedMovies } from "../context/useSavedMovies.js";

const genres = ["Drama", "Sci-fi", "Comedy", "Thriller", "Animation"];

function Profile() {
  const { user, isLoading, signOut } = useAuth();
  const { favourites, watchlist, wishlist } = useSavedMovies();
  const [logoutError, setLogoutError] = useState("");

  const handleSignOut = async () => {
    setLogoutError("");
    try {
      await signOut();
    } catch {
      setLogoutError("You were signed out locally, but the server could not invalidate your session.");
    }
  };

  if (isLoading) {
    return <main className="profile-page"><p className="profile-note">Loading your profile...</p></main>;
  }

  if (!user) {
    return (
      <main className="profile-page">
        <section className="profile-card profile-auth-required">
          <p className="profile-eyebrow">YOUR SPACE</p>
          <h1>Sign in to view your profile</h1>
          <p className="profile-card-copy">Your profile is available after you sign in to CineVerse.</p>
          <Link className="profile-signin-link" to="/auth">Sign in or create an account</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="profile-page">
      <div className="profile-content">
        <header className="profile-heading">
          <p className="profile-eyebrow">YOUR SPACE</p>
          <p>Keep track of your movie journey and shape recommendations around you.</p>
        </header>

        <section className="profile-overview" aria-labelledby="profile-name">
          <div className="profile-avatar" aria-hidden="true">
            {user.name?.charAt(0).toUpperCase() || "?"}
          </div>
          <div className="profile-identity">
            <p className="profile-eyebrow">{user.role === "admin" ? "CINEVERSE ADMIN" : "MOVIE ENTHUSIAST"}</p>
            <h2 id="profile-name">{user.name}</h2>
            <p>{user.email}</p>
          </div>
          <div className="profile-member">
            <span className="profile-status-dot" />
            <span>Profile active</span>
            <button className="profile-signout" onClick={handleSignOut} type="button">
              Sign out
            </button>
          </div>
        </section>

        {logoutError && <p className="profile-error" role="alert">{logoutError}</p>}

        <div className="profile-grid">
          <section className="profile-card profile-card--wide" aria-labelledby="taste-title">
            <div className="profile-card-heading">
              <div>
                <p className="profile-eyebrow">PERSONALIZE YOUR PICKS</p>
                <h2 id="taste-title">Your movie taste</h2>
              </div>
              <span className="profile-card-icon" aria-hidden="true">✦</span>
            </div>
            <p className="profile-card-copy">
              Choose the genres you enjoy to help make future recommendations feel more you.
            </p>
            <div className="profile-genres" aria-label="Popular movie genres">
              {genres.map((genre) => (
                <span className="profile-genre" key={genre}>{genre}</span>
              ))}
            </div>
            <p className="profile-note">Genre preferences are ready to customize as you explore.</p>
          </section>

          <section className="profile-card" aria-labelledby="activity-title">
            <p className="profile-eyebrow">YOUR ACTIVITY</p>
            <h2 id="activity-title">Your movie journey</h2>
            <div className="profile-stats">
              <Link to="/favourite" className="profile-stat">
                <strong>{favourites.length}</strong>
                <span>Favorites</span>
              </Link>
              <Link to="/watchlist" className="profile-stat">
                <strong>{watchlist.length}</strong>
                <span>Watchlist</span>
              </Link>
              <Link to="/wishlist" className="profile-stat">
                <strong>{wishlist.length}</strong>
                <span>Wishlist</span>
              </Link>
            </div>
            <p className="profile-note">
              {favourites.length + watchlist.length + wishlist.length > 0
                ? "Select any list above to view your saved movies."
                : "Your saved movies will show up here."}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

export default Profile;
