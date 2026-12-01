import { createSavedListRoutes } from "./createSavedListRoutes.js";
import {
    getFavourites,
    addFavourite,
    toggleFavourite,
    removeFavourite,
    clearFavourites
} from "../controllers/favouriteController.js";

export default createSavedListRoutes({
    getItems: getFavourites,
    addItem: addFavourite,
    toggleItem: toggleFavourite,
    removeItem: removeFavourite,
    clearItems: clearFavourites
});
