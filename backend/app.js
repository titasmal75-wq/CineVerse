import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import movieRoutes from "./routes/movieRoute.js";
import favouriteRoutes from "./routes/favouriteRoutes.js";
import watchlistRoutes from "./routes/watchlistRoutes.js";
import wishlistRoutes from "./routes/wishlistRoutes.js";

const app = express();
app.use(express.json());
app.use(cookieParser());

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""));

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
            callback(null, true);
            return;
        }
        callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true
}));

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "CineVerse backend is running",
        timestamp: new Date().toISOString()
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/movies", movieRoutes);
app.use("/api/favourites", favouriteRoutes);
app.use("/api/watchlist", watchlistRoutes);
app.use("/api/wishlist", wishlistRoutes);

const PORT = process.env.PORT || 5000;


const startServer = async () => {
    await connectDB();

    app.listen(PORT,"0.0.0.0" , () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();