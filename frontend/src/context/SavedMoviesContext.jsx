import { useCallback, useEffect, useMemo, useState } from "react";
import SavedMoviesContext from "./savedMoviesContextValue.js";
import { useAuth } from "./useAuth.js";
import favouriteApi from "../rest api layer/favouriteApi.js";
import watchlistApi from "../rest api layer/watchlistApi.js";
import wishlistApi from "../rest api layer/wishlistApi.js";

const LIST_CONFIG = {
    favourites: {
        storageKey: "cineverse:guest-favourites",
        api: favouriteApi,
        flagKey: "isFavourite",
        label: "favourites"
    },
    watchlist: {
        storageKey: "cineverse:guest-watchlist",
        api: watchlistApi,
        flagKey: "inWatchlist",
        label: "watchlist"
    },
    wishlist: {
        storageKey: "cineverse:guest-wishlist",
        api: wishlistApi,
        flagKey: "inWishlist",
        label: "wishlist"
    }
};

const LIST_KEYS = Object.keys(LIST_CONFIG);

const EMPTY_LISTS = {
    favourites: [],
    watchlist: [],
    wishlist: []
};

function normalizeMovie(movie) {
    const movieId = Number(movie?.movieId ?? movie?.id);
    if (!Number.isFinite(movieId) || movieId <= 0) return null;

    const releaseDate =
        movie.release_date ||
        (movie.release_year ? String(Math.round(Number(movie.release_year))) : "");

    return {
        id: movieId,
        movieId,
        title: movie.title || "Untitled",
        poster_path: movie.poster_path || "",
        backdrop_path: movie.backdrop_path || "",
        release_date: releaseDate,
        vote_average: Number(movie.vote_average) || 0,
        overview: movie.overview || "",
        genres: movie.genres ?? []
    };
}

function readGuestList(key) {
    try {
        const raw = localStorage.getItem(LIST_CONFIG[key].storageKey);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed.map(normalizeMovie).filter(Boolean) : [];
    } catch {
        return [];
    }
}

function writeGuestList(key, items) {
    try {
        localStorage.setItem(LIST_CONFIG[key].storageKey, JSON.stringify(items));
    } catch {
        // Ignore storage quota or private mode failures
    }
}

function readAllGuestLists() {
    return {
        favourites: readGuestList("favourites"),
        watchlist: readGuestList("watchlist"),
        wishlist: readGuestList("wishlist")
    };
}

async function syncGuestAndFetchAll() {
    const entries = await Promise.all(
        LIST_KEYS.map(async (key) => {
            const { api } = LIST_CONFIG[key];
            const guestItems = readGuestList(key);
            if (guestItems.length > 0) {
                const results = await Promise.allSettled(
                    guestItems.map((item) => api.addItem(item))
                );
                if (results.every((r) => r.status === "fulfilled")) {
                    writeGuestList(key, []);
                }
            }
            const serverItems = await api.getItems();
            return [key, serverItems.map(normalizeMovie).filter(Boolean)];
        })
    );

    return Object.fromEntries(entries);
}

export function SavedMoviesProvider({ children }) {
    const { user, isLoading: authLoading } = useAuth();
    const [lists, setLists] = useState(EMPTY_LISTS);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    const refreshAll = useCallback(async () => {
        if (authLoading) return;

        if (!user) {
            setLists(readAllGuestLists());
            setError("");
            return;
        }

        setIsLoading(true);
        setError("");
        try {
            const nextLists = await syncGuestAndFetchAll();
            setLists(nextLists);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to load your saved movies.");
        } finally {
            setIsLoading(false);
        }
    }, [user, authLoading]);

    useEffect(() => {
        if (authLoading) return;
        let isMounted = true;

        if (!user) {
            Promise.resolve().then(() => {
                if (!isMounted) return;
                setLists(readAllGuestLists());
                setError("");
                setIsLoading(false);
            });
            return () => {
                isMounted = false;
            };
        }

        Promise.resolve()
            .then(() => {
                if (!isMounted) return null;
                setIsLoading(true);
                setError("");
                return syncGuestAndFetchAll();
            })
            .then((nextLists) => {
                if (isMounted && nextLists) setLists(nextLists);
            })
            .catch((err) => {
                if (isMounted) {
                    setError(err.response?.data?.message || "Failed to load your saved movies.");
                }
            })
            .finally(() => {
                if (isMounted) setIsLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [user, authLoading]);

    const idSets = useMemo(
        () => ({
            favourites: new Set(lists.favourites.map((m) => m.movieId)),
            watchlist: new Set(lists.watchlist.map((m) => m.movieId)),
            wishlist: new Set(lists.wishlist.map((m) => m.movieId))
        }),
        [lists]
    );

    const isInList = useCallback(
        (listKey, movieId) => idSets[listKey]?.has(Number(movieId)) ?? false,
        [idSets]
    );

    const toggleListItem = useCallback(
        async (listKey, movie) => {
            const config = LIST_CONFIG[listKey];
            const normalized = normalizeMovie(movie);
            if (!config || !normalized) return false;

            const currentlySaved = idSets[listKey].has(normalized.movieId);
            const nextSaved = !currentlySaved;
            const previousList = lists[listKey];
            const updatedList = nextSaved
                ? [normalized, ...previousList.filter((m) => m.movieId !== normalized.movieId)]
                : previousList.filter((m) => m.movieId !== normalized.movieId);

            setLists((prev) => ({ ...prev, [listKey]: updatedList }));
            setError("");

            if (!user) {
                writeGuestList(listKey, updatedList);
                return nextSaved;
            }

            try {
                const res = await config.api.toggleItem(normalized);
                if (typeof res?.[config.flagKey] === "boolean" && res[config.flagKey] !== nextSaved) {
                    await refreshAll();
                }
                return res?.[config.flagKey] ?? nextSaved;
            } catch (err) {
                setLists((prev) => ({ ...prev, [listKey]: previousList }));
                setError(err.response?.data?.message || `Could not update ${config.label}.`);
                return currentlySaved;
            }
        },
        [idSets, lists, user, refreshAll]
    );

    const removeListItem = useCallback(
        async (listKey, movieId) => {
            const config = LIST_CONFIG[listKey];
            const targetId = Number(movieId);
            if (!config || !Number.isFinite(targetId)) return;

            const previousList = lists[listKey];
            const updatedList = previousList.filter((m) => m.movieId !== targetId);
            setLists((prev) => ({ ...prev, [listKey]: updatedList }));
            setError("");

            if (!user) {
                writeGuestList(listKey, updatedList);
                return;
            }

            try {
                await config.api.removeItem(targetId);
            } catch (err) {
                setLists((prev) => ({ ...prev, [listKey]: previousList }));
                setError(err.response?.data?.message || `Could not remove from ${config.label}.`);
            }
        },
        [lists, user]
    );

    const clearList = useCallback(
        async (listKey) => {
            const config = LIST_CONFIG[listKey];
            if (!config) return;

            const previousList = lists[listKey];
            setLists((prev) => ({ ...prev, [listKey]: [] }));
            setError("");

            if (!user) {
                writeGuestList(listKey, []);
                return;
            }

            try {
                await config.api.clearItems();
            } catch (err) {
                setLists((prev) => ({ ...prev, [listKey]: previousList }));
                setError(err.response?.data?.message || `Could not clear ${config.label}.`);
            }
        },
        [lists, user]
    );

    const clearSavedCollection = useCallback(async () => {
        const previousFavourites = lists.favourites;
        const previousWatchlist = lists.watchlist;
        setLists((prev) => ({ ...prev, favourites: [], watchlist: [] }));
        setError("");

        if (!user) {
            writeGuestList("favourites", []);
            writeGuestList("watchlist", []);
            return;
        }

        try {
            await Promise.all([
                LIST_CONFIG.favourites.api.clearItems(),
                LIST_CONFIG.watchlist.api.clearItems()
            ]);
        } catch (err) {
            setLists((prev) => ({
                ...prev,
                favourites: previousFavourites,
                watchlist: previousWatchlist
            }));
            setError(err.response?.data?.message || "Could not clear your saved collection.");
        }
    }, [lists.favourites, lists.watchlist, user]);

    // Merged Favourites + Watchlist deduplicated by movieId
    const mergedSaved = useMemo(() => {
        const map = new Map();
        for (const item of [...lists.favourites, ...lists.watchlist]) {
            if (!map.has(item.movieId)) {
                map.set(item.movieId, item);
            }
        }
        return Array.from(map.values());
    }, [lists.favourites, lists.watchlist]);

    const value = useMemo(
        () => ({
            favourites: lists.favourites,
            watchlist: lists.watchlist,
            wishlist: lists.wishlist,
            mergedSaved,
            favouriteIds: idSets.favourites,
            watchlistIds: idSets.watchlist,
            wishlistIds: idSets.wishlist,
            isLoading,
            error,
            isInList,
            toggleListItem,
            removeListItem,
            clearList,
            clearSavedCollection,
            refreshAll
        }),
        [
            lists.favourites,
            lists.watchlist,
            lists.wishlist,
            mergedSaved,
            idSets,
            isLoading,
            error,
            isInList,
            toggleListItem,
            removeListItem,
            clearList,
            clearSavedCollection,
            refreshAll
        ]
    );

    return (
        <SavedMoviesContext.Provider value={value}>
            {children}
        </SavedMoviesContext.Provider>
    );
}
