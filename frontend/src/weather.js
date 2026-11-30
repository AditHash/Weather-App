import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Moon, Sun } from "lucide-react";

export const conditions = {
    sunny: { label: "Sunny", Icon: Sun },
    cloudy: { label: "Partly cloudy", Icon: CloudSun },
    overcast: { label: "Overcast", Icon: Cloud },
    rain: { label: "Rain", Icon: CloudRain },
    fog: { label: "Fog", Icon: CloudFog },
    storm: { label: "Thunderstorms", Icon: CloudLightning },
    snow: { label: "Snow", Icon: CloudSnow },
    night: { label: "Clear night", Icon: Moon }
};

export function conditionFor(code, day = 1) {
    if (code >= 95) return "storm";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
    if (code >= 51) return "rain";
    if (code >= 45) return "fog";
    if (code === 3) return "overcast";
    if (code > 0) return "cloudy";
    return day ? "sunny" : "night";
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
