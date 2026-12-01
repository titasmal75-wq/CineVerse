import Watchlist from "../models/Watchlist.js";
import { createSavedListController } from "./createSavedListController.js";

const controller = createSavedListController({
    Model: Watchlist,
    listKey: "watchlist",
    itemKey: "item",
    flagKey: "inWatchlist",
    label: "watchlist"
});

export const getWatchlist = controller.getItems;
export const addWatchlistItem = controller.addItem;
export const toggleWatchlist = controller.toggleItem;
export const removeWatchlistItem = controller.removeItem;
export const clearWatchlist = controller.clearItems;
