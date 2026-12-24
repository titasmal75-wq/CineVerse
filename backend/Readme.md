# CineVerse Backend

The CineVerse backend is an Express 5 REST API for authentication, TMDB movie discovery, favourites, watchlists, and wishlists.

## Technology

- Node.js with ES modules
- Express 5
- MongoDB with Mongoose
- JWT authentication
- TMDB API

## Prerequisites

- Node.js
- MongoDB or a MongoDB Atlas connection string
- A TMDB API key or read access token

## Setup

```powershell
cd backend
npm install
```

Create `backend/.env`:

```dotenv
MONGO_URI=mongodb://localhost:27017/cineverse
TMDB_API_KEY=your_tmdb_api_key
# Alternatively, use a TMDB v4 access token:
# TMDB_ACCESS_TOKEN=your_tmdb_access_token
ACCESS_TOKEN_SECRET=replace_with_a_long_random_secret
REFRESH_TOKEN_SECRET=replace_with_a_different_long_random_secret
CLIENT_URL=http://localhost:5173
PORT=5000
NODE_ENV=development
```

Use either `TMDB_API_KEY` or `TMDB_ACCESS_TOKEN`.

## Run

Development mode with automatic restart:

```powershell
npm run dev
```

Production-style start:

```powershell
npm start
```

The API listens on `http://localhost:5000` by default.

## API Routes

| Area | Base route | Authentication |
| --- | --- | --- |
| Authentication | `/api/auth` | Public or protected where noted |
| Movies | `/api/movies` | Public |
| Favourites | `/api/favourites` | JWT required |
| Watchlist | `/api/watchlist` | JWT required |
| Wishlist | `/api/wishlist` | JWT required |

Authentication endpoints include registration, login, refresh, logout, and the protected `/api/auth/me` endpoint. Refresh tokens are stored in an HTTP-only cookie.

### Movie endpoints

- `GET /api/movies/popular?page=1`
- `GET /api/movies/trending`
- `GET /api/movies/search?query=<title>&page=1`
- `GET /api/movies/:id`

See the route and controller files for collection-specific favourites, watchlist, and wishlist operations.

## CORS and Cookies

`CLIENT_URL` controls the allowed frontend origin. In production, set it to the deployed frontend URL and `NODE_ENV=production` so refresh and logout cookies use secure, cross-site settings.