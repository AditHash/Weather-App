import { fileURLToPath } from "node:url";
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import morgan from "morgan";
import logger from "./utils/logger.js";
import weatherRouter from "./routes/weather.routes.js";
import forecastRouter from "./routes/forecast.routes.js";
import skylarkRouter from "./routes/skylark.routes.js";
import { apiRateLimit } from "./utils/rateLimit.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware
app.disable("x-powered-by");
morgan.token("path", (req) => req.originalUrl.split("?", 1)[0]);
app.use(morgan(":method :path :status :response-time ms"));
app.use(cors({ origin: ["http://localhost:5173", "http://127.0.0.1:5173"] }));
app.use("/api", (_req, res, next) => {
    res.set({
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'"
    });
    next();
}, apiRateLimit());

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
