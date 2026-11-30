import { Router } from "express";
import { nearbyCity } from "../services/nearbyCity.js";

const router = Router();
const forecastHost = "https://api.open-meteo.com/v1/forecast";
const airHost = "https://air-quality-api.open-meteo.com/v1/air-quality";
const searchHost = "https://geocoding-api.open-meteo.com/v1/search";
const radarHost = "https://api.rainviewer.com/public/weather-maps.json";
const cache = new Map();

async function upstream(endpoint, params, ttl = 300_000) {
    const url = new URL(endpoint);
    url.search = new URLSearchParams(params);
    const key = url.href;
    const cached = cache.get(key);
    if (cached?.expires > Date.now()) return cached.value;
    const value = (async () => {
        const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
        if (!response.ok) {
            const detail = (await response.text().catch(() => "")).slice(0, 200);
            throw new Error(`Provider HTTP ${response.status} from ${url.host}: ${detail}`);
        }
        return response.json();
    })();
    if (cache.size >= 300 && !cached) cache.delete(cache.keys().next().value);
    cache.set(key, { value, expires: Date.now() + ttl, stale: cached?.stale });
    try {
        const data = await value;
        if (cache.get(key)?.value === value) cache.get(key).stale = data;
        return data;
    } catch (error) {
        console.error(`[upstream] ${error.message}`);
        // Keep serving the last good response when the provider fails or rate-limits us.
        const stale = cache.get(key)?.stale;
        if (cache.get(key)?.value === value) {
            if (stale) cache.set(key, { value: Promise.resolve(stale), expires: Date.now() + 60_000, stale });
            else cache.delete(key);
        }
        if (stale) return stale;
        throw error;
    }
}

function coordinate(value, limit) {
    if (typeof value !== "string" || !value.trim()) return NaN;
    const number = Number(value);
    return Math.abs(number) <= limit ? Number(number.toFixed(3)) : NaN;
}

const currentFields = "temperature_2m,is_day,weather_code";

router.get("/nearby", (req, res) => {
    const latitude = coordinate(req.query.lat, 90);
    const longitude = coordinate(req.query.lon, 180);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return res.status(400).json({ error: "Valid latitude and longitude are required." });
    }

    res.json({ city: nearbyCity(latitude, longitude) });
});

router.get("/readings", async (req, res) => {
    const points = typeof req.query.points === "string" ? req.query.points.split(";") : [];
    const coordinates = points.map((point) => {
        const [lat, lon, extra] = point.split(",");
        return extra === undefined ? [coordinate(lat, 90), coordinate(lon, 180)] : [];
    });
    if (!points.length || points.length > 12 ||
        coordinates.some((pair) => pair.length !== 2 || !pair.every(Number.isFinite))) {
        return res.status(400).json({ error: "Supply up to 12 valid coordinate pairs." });
    }
    try {
        const response = await upstream(forecastHost, {
            latitude: coordinates.map(([lat]) => lat).join(","),
            longitude: coordinates.map(([, lon]) => lon).join(","),
            current: currentFields
        });
        res.json((Array.isArray(response) ? response : [response]).map((entry) => entry.current ?? null));
    } catch {
        res.status(502).json({ error: "Saved location readings are temporarily unavailable." });
    }
});

router.get("/places", async (req, res) => {
    const name = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (name.length < 2 || name.length > 100) {
        return res.status(400).json({ error: "Enter a city name between 2 and 100 characters." });
    }
    try {
        const { results = [] } = await upstream(searchHost, { name, count: 8, language: "en" }, 3_600_000);
        res.json(results.map((place) => ({
            id: String(place.id),
            name: place.name,
            region: place.admin1 ?? "",
            country: place.country ?? "",
            latitude: place.latitude,
            longitude: place.longitude
        })));
    } catch {
        res.status(502).json({ error: "City search is temporarily unavailable." });
    }
});

router.get("/outlook", async (req, res) => {
    const latitude = coordinate(req.query.lat, 90);
    const longitude = coordinate(req.query.lon, 180);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return res.status(400).json({ error: "Valid latitude and longitude are required." });
    }

    const location = { latitude, longitude, timezone: "auto", timeformat: "unixtime" };
    const [weather, air] = await Promise.allSettled([
        upstream(forecastHost, {
            ...location,
            forecast_days: 10,
            current: currentFields + ",relative_humidity_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl",
            hourly: "temperature_2m,weather_code,is_day,precipitation_probability,visibility,uv_index,wind_speed_10m",
            daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max"
        }),
        upstream(airHost, { ...location, current: "us_aqi", forecast_days: 1 })
    ]);
    if (weather.status === "rejected") {
        return res.status(502).json({ error: "Weather data is temporarily unavailable." });
    }

    res.json({
        timezone: weather.value.timezone,
        current: weather.value.current,
        hourly: weather.value.hourly,
        daily: weather.value.daily,
        airQuality: air.status === "fulfilled" ? air.value.current?.us_aqi ?? null : null
    });
});

router.get("/radar", async (_req, res) => {
    try {
        const data = await upstream(radarHost, {});
        const frames = data.radar.past.filter((frame) =>
            Number.isFinite(frame.time) && /^\/v2\/radar\/[a-f0-9]+$/.test(frame.path));
        if (data.host !== "https://tilecache.rainviewer.com" || !frames.length) {
            throw new Error("Missing radar frames");
        }
        res.json({ host: data.host, frames });
    } catch {
        res.status(502).json({ error: "Radar is temporarily unavailable." });
    }
});

export default router;
