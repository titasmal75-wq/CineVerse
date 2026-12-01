import { useCallback } from "react";
import { useSavedMovies } from "./useSavedMovies.js";

export function useWatchlist() {
    const {
        watchlist,
        watchlistIds,
        isLoading,
        error,
        isInList,
        toggleListItem,
        removeListItem,
        clearList,
        refreshAll
    } = useSavedMovies();

    const isInWatchlist = useCallback(
        (movieId) => isInList("watchlist", movieId),
        [isInList]
    );

    const toggleWatchlist = useCallback(
        (movie) => toggleListItem("watchlist", movie),
        [toggleListItem]
    );

    const removeWatchlistItem = useCallback(
        (movieId) => removeListItem("watchlist", movieId),
        [removeListItem]
    );

    const clearWatchlist = useCallback(
        () => clearList("watchlist"),
        [clearList]
    );

    return {
        watchlist,
        watchlistIds,
        isLoading,
        error,
        isInWatchlist,
        toggleWatchlist,
        removeWatchlistItem,
        clearWatchlist,
        refreshWatchlist: refreshAll
    };
}
