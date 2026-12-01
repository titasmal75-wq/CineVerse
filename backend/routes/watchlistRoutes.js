import { createSavedListRoutes } from "./createSavedListRoutes.js";
import {
    getWatchlist,
    addWatchlistItem,
    toggleWatchlist,
    removeWatchlistItem,
    clearWatchlist
} from "../controllers/watchlistController.js";

export default createSavedListRoutes({
    getItems: getWatchlist,
    addItem: addWatchlistItem,
    toggleItem: toggleWatchlist,
    removeItem: removeWatchlistItem,
    clearItems: clearWatchlist
});
