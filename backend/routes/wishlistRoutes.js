import { createSavedListRoutes } from "./createSavedListRoutes.js";
import {
    getWishlist,
    addWishlistItem,
    toggleWishlist,
    removeWishlistItem,
    clearWishlist
} from "../controllers/wishlistController.js";

export default createSavedListRoutes({
    getItems: getWishlist,
    addItem: addWishlistItem,
    toggleItem: toggleWishlist,
    removeItem: removeWishlistItem,
    clearItems: clearWishlist
});
