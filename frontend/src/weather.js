import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Sun } from "lucide-react";

export const conditions = {
    sunny: { label: "Sunny", Icon: Sun },
    cloudy: { label: "Partly cloudy", Icon: CloudSun },
    cloudyNight: { label: "Partly cloudy", Icon: CloudMoon },
    overcast: { label: "Overcast", Icon: Cloud },
    drizzle: { label: "Drizzle", Icon: CloudDrizzle },
    rain: { label: "Rain", Icon: CloudRain },
    freezingRain: { label: "Freezing rain", Icon: CloudSnow },
    fog: { label: "Fog", Icon: CloudFog },
    storm: { label: "Thunderstorms", Icon: CloudLightning },
    snow: { label: "Snow", Icon: CloudSnow },
    night: { label: "Clear night", Icon: Moon }
};

export function conditionFor(code, day = 1) {
    if (code === 0) return day ? "sunny" : "night";
    if (code === 1 || code === 2) return day ? "cloudy" : "cloudyNight";
    if (code === 3) return "overcast";
    if ([45, 48].includes(code)) return "fog";
    if ([51, 53, 55].includes(code)) return "drizzle";
    if ([56, 57, 66, 67].includes(code)) return "freezingRain";
    if ([61, 63, 65, 80, 81, 82].includes(code)) return "rain";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
    if ([95, 96, 99].includes(code)) return "storm";
    // Unknown or missing code: neutral sky rather than guessing sun or moon.
    return "overcast";
}

export function conditionNameFor(code, day = 1) {
    const labels = {
        0: day ? "Clear sky" : "Clear night", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
        45: "Fog", 48: "Rime fog", 51: "Light drizzle", 53: "Drizzle", 55: "Dense drizzle",
        56: "Light freezing drizzle", 57: "Dense freezing drizzle", 61: "Light rain", 63: "Rain",
        65: "Heavy rain", 66: "Light freezing rain", 67: "Heavy freezing rain", 71: "Light snow",
        73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Rain showers", 81: "Heavy rain showers",
        82: "Violent rain showers", 85: "Snow showers", 86: "Heavy snow showers",
        95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Severe thunderstorm with hail"
    };
    return labels[code] || conditions[conditionFor(code, day)].label;
}

export function degrees(value, unit) {
    if (!Number.isFinite(value)) return "—";
    return `${Math.round(unit === "F" ? value * 1.8 + 32 : value)}°`;
}

export function wind(value, unit) {
    if (!Number.isFinite(value)) return "—";
    const units = { "km/h": 1, mph: 0.621371, "m/s": 1 / 3.6 };
    return `${Math.round(value * units[unit])} ${unit}`;
}

export function localTime(timestamp, timezone, options = { hour: "numeric", minute: "2-digit" }) {
    if (!Number.isFinite(timestamp)) return "—";
    return new Intl.DateTimeFormat(undefined, { timeZone: timezone, ...options }).format(timestamp * 1000);
}

const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function locateCity(latitude, longitude) {
    const url = new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
    url.search = new URLSearchParams({ latitude, longitude, localityLanguage: "en" });
    const response = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(4500)
    });
    if (!response.ok) return null;

    const result = await response.json();
    const source = result.lookupSource?.toLowerCase().replace(/[\s-]/g, "");
    if (source !== "coordinates" && source !== "reversegeocoding") return null;
    const name = result.city?.trim() || result.locality?.trim();
    return name ? { name, region: result.principalSubdivision, country: result.countryName } : null;
}

export async function request(path, params, signal) {
    const query = params ? `?${new URLSearchParams(params)}` : "";
    const response = await fetch(`${base}/${path}${query}`, { signal });
    const body = await response.json().catch(() => null);
    if (!response.ok || body === null) throw new Error(body?.error || "Could not load weather data.");
    return body;
}

export function readStorage(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(`skylark:${key}`)) ?? fallback;
    } catch {
        return fallback;
    }
}

export function saveStorage(key, value) {
    try {
        localStorage.setItem(`skylark:${key}`, JSON.stringify(value));
    } catch {
        // The session still works when browser storage is disabled.
    }
}

export function forgetGps() {
    try {
        localStorage.removeItem("skylark:locationDisclosure");
        Object.keys(localStorage)
            .filter((key) => key.startsWith("skylark:notice:gps:"))
            .forEach((key) => localStorage.removeItem(key));
    } catch {
        // Browser storage can be unavailable.
    }
}
