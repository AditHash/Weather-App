import express from "express";
import axios from "axios";
import logger from "../utils/logger.js";
import { getCoordinates } from "../services/weather.service.js";

const router = express.Router();

router.get("/weather", async (req, res) => {
    const { city } = req.query;

    if (typeof city !== "string" || !city.trim()) {
        return res.status(400).json({
            error: "City is required"
        });
    }

    try {
        const locations = await getCoordinates(city.trim());

        if (locations.length === 0) {
            return res.status(404).json({
                error: "City not found"
            });
        }

        const { lat, lon } = locations[0];
        const response = await axios.get(
            "https://api.openweathermap.org/data/2.5/weather",
            {
                params: {
                    lat,
                    lon,
                    appid: process.env.OPENWEATHER_API_KEY,
                    units: "metric"
                },
                timeout: 5000
            }
        );

        res.json(response.data);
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
