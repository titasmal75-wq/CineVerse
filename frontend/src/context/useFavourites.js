import { useCallback } from "react";
import { useSavedMovies } from "./useSavedMovies.js";

export function useFavourites() {
    const {
        favourites,
        favouriteIds,
        isLoading,
        error,
        isInList,
        toggleListItem,
        removeListItem,
        clearList,
        refreshAll
    } = useSavedMovies();

    const isFavourite = useCallback(
        (movieId) => isInList("favourites", movieId),
        [isInList]
    );

    const toggleFavourite = useCallback(
        (movie) => toggleListItem("favourites", movie),
        [toggleListItem]
    );

    const removeFavourite = useCallback(
        (movieId) => removeListItem("favourites", movieId),
        [removeListItem]
    );

    const clearAllFavourites = useCallback(
        () => clearList("favourites"),
        [clearList]
    );

    return {
        favourites,
        favouriteIds,
        isLoading,
        error,
        isFavourite,
        toggleFavourite,
        removeFavourite,
        clearAllFavourites,
        refreshFavourites: refreshAll
    };
}
