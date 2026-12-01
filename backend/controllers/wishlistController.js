import Wishlist from "../models/Wishlist.js";
import { createSavedListController } from "./createSavedListController.js";

const controller = createSavedListController({
    Model: Wishlist,
    listKey: "wishlist",
    itemKey: "item",
    flagKey: "inWishlist",
    label: "wishlist"
});

export const getWishlist = controller.getItems;
export const addWishlistItem = controller.addItem;
export const toggleWishlist = controller.toggleItem;
export const removeWishlistItem = controller.removeItem;
export const clearWishlist = controller.clearItems;
