import { Route, Routes } from "react-router-dom";
import Profile from "../pages/Profile";
import NotFound from "../pages/NotFound";
import Home from "../pages/Home";
import MovieDetails from "../pages/MovieDetail";
import FindYourType from "../pages/FindYourType";
import Auth from "../pages/Auth";
import SavedCollection from "../pages/SavedCollection";
import Wishlist from "../pages/Wishlist";
import Assistant from "../pages/Assistant";
import AIMovieAssistant from "../components/AIMovieAssistant";

export default function RoutePage() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/saved" element={<SavedCollection key="all" defaultTab="all" />} />
      <Route path="/favourite" element={<SavedCollection key="favourites" defaultTab="favourites" />} />
      <Route path="/watchlist" element={<SavedCollection key="watchlist" defaultTab="watchlist" />} />
      <Route path="/wishlist" element={<Wishlist />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/login" element={<Auth />} />
      <Route path="/movie/:id" element={<MovieDetails />} />
      <Route path="/recommendations" element={<FindYourType />} />
      <Route path="/assistant" element={<Assistant />} />
      <Route path="/ai-assistant" element={<AIMovieAssistant />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
