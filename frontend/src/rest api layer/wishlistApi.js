import { createSavedListApi } from "./createSavedListApi.js";

const base = createSavedListApi("/wishlist", {
    listKey: "wishlist",
    itemKey: "item"
});

export const wishlistApi = {
    ...base,
    getWishlist: base.getItems,
    addWishlistItem: base.addItem,
    toggleWishlist: base.toggleItem,
    removeWishlistItem: base.removeItem,
    clearWishlist: base.clearItems
};

export default wishlistApi;
