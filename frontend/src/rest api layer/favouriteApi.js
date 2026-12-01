import { createSavedListApi } from "./createSavedListApi.js";

const base = createSavedListApi("/favourites", {
    listKey: "favourites",
    itemKey: "favourite"
});

export const favouriteApi = {
    ...base,
    getFavourites: base.getItems,
    addFavourite: base.addItem,
    toggleFavourite: base.toggleItem,
    removeFavourite: base.removeItem,
    clearFavourites: base.clearItems
};

export default favouriteApi;
