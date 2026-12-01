import Favourite from "../models/Favourite.js";
import { createSavedListController } from "./createSavedListController.js";

const controller = createSavedListController({
    Model: Favourite,
    listKey: "favourites",
    itemKey: "favourite",
    flagKey: "isFavourite",
    label: "favourites"
});

export const getFavourites = controller.getItems;
export const addFavourite = controller.addItem;
export const toggleFavourite = controller.toggleItem;
export const removeFavourite = controller.removeItem;
export const clearFavourites = controller.clearItems;
