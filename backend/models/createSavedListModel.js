import mongoose from "mongoose";

export function createSavedListModel(modelName) {
    const schema = new mongoose.Schema(
        {
            userId: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                required: true,
                index: true
            },
            movieId: {
                type: Number,
                required: true
            },
            title: {
                type: String,
                required: true,
                trim: true
            },
            poster_path: {
                type: String,
                default: ""
            },
            backdrop_path: {
                type: String,
                default: ""
            },
            release_date: {
                type: String,
                default: ""
            },
            vote_average: {
                type: Number,
                default: 0
            },
            overview: {
                type: String,
                default: ""
            },
            genres: {
                type: mongoose.Schema.Types.Mixed,
                default: []
            }
        },
        { timestamps: true }
    );

    schema.index({ userId: 1, movieId: 1 }, { unique: true });

    return mongoose.models[modelName] || mongoose.model(modelName, schema);
}
