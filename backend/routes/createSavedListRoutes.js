import express from "express";
import protect from "../middlewares/authMiddleware.js";

export function createSavedListRoutes(handlers) {
    const router = express.Router();

    router.use(protect);

    router.get("/", handlers.getItems);
    router.post("/", handlers.addItem);
    router.post("/toggle", handlers.toggleItem);
    router.delete("/", handlers.clearItems);
    router.delete("/:movieId", handlers.removeItem);

    return router;
}
