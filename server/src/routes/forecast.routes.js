import express from "express";
import logger from "../utils/logger.js";
import { getForecastByCity } from "../services/weather.service.js";

const router = express.Router();

router.get("/forecast", async (req, res) => {
    const { city } = req.query;

    if (typeof city !== "string" || !city.trim()) {
        return res.status(400).json({
            error: "City is required"
        });
    }

    try {
        const forecast = await getForecastByCity(city.trim());

        if (!forecast) {
            return res.status(404).json({
                error: "City not found"
            });
        }

        res.json(forecast);
    } catch (error) {
        logger.error("Failed to fetch forecast", {
            status: error.response?.status,
            code: error.code
        });

        res.status(502).json({
            error: "Failed to fetch forecast data"
        });
    }
});

export default router;
