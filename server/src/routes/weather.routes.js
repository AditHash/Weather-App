import express from "express";
import logger from "../utils/logger.js";
import {
    getCitySuggestions,
    getWeatherByCity
} from "../services/weather.service.js";

const router = express.Router();

router.get("/cities", async (req, res) => {
    const { q } = req.query;

    if (typeof q !== "string" || q.trim().length < 2) {
        return res.status(400).json({
            error: "Search query must contain at least 2 characters"
        });
    }

    try {
        const suggestions = await getCitySuggestions(q.trim());
        res.json(suggestions);
    } catch (error) {
        logger.error("Failed to fetch city suggestions", {
            status: error.response?.status,
            code: error.code
        });

        res.status(502).json({
            error: "Failed to fetch city suggestions"
        });
    }
});

router.get("/weather", async (req, res) => {
    const { city } = req.query;

    if (typeof city !== "string" || !city.trim()) {
        return res.status(400).json({
            error: "City is required"
        });
    }

    try {
        const weather = await getWeatherByCity(city.trim());

        if (!weather) {
            return res.status(404).json({
                error: "City not found"
            });
        }

        res.json(weather);
    } catch (error) {
        logger.error("Failed to fetch weather", {
            status: error.response?.status,
            code: error.code
        });

        res.status(502).json({
            error: "Failed to fetch weather data"
        });
    }
});

export default router;
