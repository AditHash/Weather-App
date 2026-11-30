import { fileURLToPath } from "node:url";
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import morgan from "morgan";
import logger from "./utils/logger.js";
import weatherRouter from "./routes/weather.routes.js";
import forecastRouter from "./routes/forecast.routes.js";
import skylarkRouter from "./routes/skylark.routes.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware
app.use(express.json());
app.use(morgan("dev"));
app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));

// Routes
app.use("/api", weatherRouter);
app.use("/api", forecastRouter);
app.use("/api", skylarkRouter);

if (process.env.NODE_ENV === "production") {
    const frontend = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
    app.use(express.static(frontend));
}

app.get("/", (_req, res) => {
    res.json({ message: "Welcome to Weather API" });
});

// Start server
app.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
});
