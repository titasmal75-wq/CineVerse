function normalizeMoviePayload(body) {
    const rawId = body.movieId ?? body.id;
    const movieId = Number(rawId);

    if (!Number.isFinite(movieId) || movieId <= 0) {
        return { error: "Valid movieId is required" };
    }

    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) {
        return { error: "Movie title is required" };
    }

    const releaseDate =
        body.release_date ||
        (body.release_year ? String(Math.round(Number(body.release_year))) : "");

    return {
        data: {
            movieId,
            title,
            poster_path: body.poster_path || "",
            backdrop_path: body.backdrop_path || "",
            release_date: releaseDate,
            vote_average: Number(body.vote_average) || 0,
            overview: body.overview || "",
            genres: body.genres ?? []
        }
    };
}

export function createSavedListController({
    Model,
    listKey,
    itemKey = "item",
    flagKey = "saved",
    label
}) {
    const formatDoc = (doc) => ({
        ...doc,
        id: doc.movieId
    });

    const getItems = async (req, res) => {
        try {
            const items = await Model.find({ userId: req.user.id })
                .sort({ createdAt: -1 })
                .lean();

            return res.status(200).json({
                success: true,
                [listKey]: items.map(formatDoc)
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message || `Failed to load ${label}`
            });
        }
    };

    const addItem = async (req, res) => {
        try {
            const parsed = normalizeMoviePayload(req.body);
            if (parsed.error) {
                return res.status(400).json({
                    success: false,
                    message: parsed.error
                });
            }

            const existing = await Model.findOne({
                userId: req.user.id,
                movieId: parsed.data.movieId
            });

            if (existing) {
                return res.status(200).json({
                    success: true,
                    message: `Movie is already in ${label}`,
                    [itemKey]: formatDoc(existing.toObject())
                });
            }

            const item = await Model.create({
                userId: req.user.id,
                ...parsed.data
            });

            return res.status(201).json({
                success: true,
                message: `Added to ${label}`,
                [itemKey]: formatDoc(item.toObject())
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message || `Failed to add to ${label}`
            });
        }
    };

    const toggleItem = async (req, res) => {
        try {
            const rawId = req.body.movieId ?? req.body.id;
            const movieId = Number(rawId);

            if (!Number.isFinite(movieId) || movieId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Valid movieId is required"
                });
            }

            const existing = await Model.findOneAndDelete({
                userId: req.user.id,
                movieId
            });

            if (existing) {
                return res.status(200).json({
                    success: true,
                    [flagKey]: false,
                    movieId,
                    message: `Removed from ${label}`
                });
            }

            const parsed = normalizeMoviePayload(req.body);
            if (parsed.error) {
                return res.status(400).json({
                    success: false,
                    message: parsed.error
                });
            }

            const item = await Model.create({
                userId: req.user.id,
                ...parsed.data
            });

            return res.status(201).json({
                success: true,
                [flagKey]: true,
                movieId,
                message: `Added to ${label}`,
                [itemKey]: formatDoc(item.toObject())
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message || `Failed to update ${label}`
            });
        }
    };

    const removeItem = async (req, res) => {
        try {
            const movieId = Number(req.params.movieId);

            if (!Number.isFinite(movieId) || movieId <= 0) {
                return res.status(400).json({
                    success: false,
                    message: "Valid movieId is required"
                });
            }

            const deleted = await Model.findOneAndDelete({
                userId: req.user.id,
                movieId
            });

            if (!deleted) {
                return res.status(404).json({
                    success: false,
                    message: `${label} item not found`
                });
            }

            return res.status(200).json({
                success: true,
                movieId,
                message: `Removed from ${label}`
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message || `Failed to remove from ${label}`
            });
        }
    };

    const clearItems = async (req, res) => {
        try {
            await Model.deleteMany({ userId: req.user.id });

            return res.status(200).json({
                success: true,
                message: `${label} cleared`
            });
        } catch (error) {
            return res.status(500).json({
                success: false,
                message: error.message || `Failed to clear ${label}`
            });
        }
    };

    return {
        getItems,
        addItem,
        toggleItem,
        removeItem,
        clearItems
    };
}
