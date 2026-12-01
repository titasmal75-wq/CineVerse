import { createSavedListApi } from "./createSavedListApi.js";

const base = createSavedListApi("/watchlist", {
    listKey: "watchlist",
    itemKey: "item"
});

const watchlistApi = {
    ...base,
    getWatchlist: base.getItems,
    addWatchlistItem: base.addItem,
    toggleWatchlist: base.toggleItem,
    removeWatchlistItem: base.removeItem,
    clearWatchlist: base.clearItems
};

export default watchlistApi;
