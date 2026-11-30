import express from "express";
import logger from "../utils/logger.js";
import { getWeatherByCity } from "../services/weather.service.js";

const router = express.Router();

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
