import { useCallback } from "react";
import { useSavedMovies } from "./useSavedMovies.js";

export function useWishlist() {
    const {
        wishlist,
        wishlistIds,
        isLoading,
        error,
        isInList,
        toggleListItem,
        removeListItem,
        clearList,
        refreshAll
    } = useSavedMovies();

    const isInWishlist = useCallback(
        (movieId) => isInList("wishlist", movieId),
        [isInList]
    );

    const toggleWishlist = useCallback(
        (movie) => toggleListItem("wishlist", movie),
        [toggleListItem]
    );

    const removeWishlistItem = useCallback(
        (movieId) => removeListItem("wishlist", movieId),
        [removeListItem]
    );

    const clearWishlist = useCallback(
        () => clearList("wishlist"),
        [clearList]
    );

    return {
        wishlist,
        wishlistIds,
        isLoading,
        error,
        isInWishlist,
        toggleWishlist,
        removeWishlistItem,
        clearWishlist,
        refreshWishlist: refreshAll
    };
}
