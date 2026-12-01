import { useContext } from "react";
import SavedMoviesContext from "./savedMoviesContextValue.js";

export function useSavedMovies() {
    const context = useContext(SavedMoviesContext);

    if (!context) {
        throw new Error("useSavedMovies must be used within a SavedMoviesProvider");
    }

    return context;
}
