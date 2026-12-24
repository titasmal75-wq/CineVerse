# CineVerse Frontend

The CineVerse frontend is a React 19 single-page application built with Vite. It provides authentication, movie discovery and details, saved collections, recommendations, and the CineMate chat assistant.

## Technology

- React 19
- React Router
- Vite
- Axios and Fetch API
- Context-based auth and saved-movie state

## Prerequisites

- Node.js
- The CineVerse backend running on port `5000`
- The optional ML API running on port `8000`

## Setup

```powershell
cd frontend
npm install
```

Create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
VITE_API_BASE_URL=http://localhost:5000/api/movies
VITE_ML_API_URL=http://localhost:8000
```

The URL values above are the development defaults and can be changed for deployed services.

## Run

```powershell
npm run dev
```

Open `http://localhost:5173`.

## Quality and Build

```powershell
npm run lint
npm run build
npm run preview
```

`npm run preview` serves the production build locally after it has been created.

## Main Features

- Popular, trending, and searchable TMDB movies
- Movie detail pages
- Registration and login with refresh-token session handling
- Favourites, watchlist, and wishlist collections
- Content-based movie recommendations
- CineMate AI movie chat
