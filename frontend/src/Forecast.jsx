import React, { useState } from "react";
import { ArrowDown, ArrowUp, CalendarDays, Clock3, Compass, Droplets, Eye, Gauge, MapPin, Star, Sun, Sunrise, Sunset, Wind } from "lucide-react";
import { conditionFor, conditions, degrees, localTime, wind } from "./weather.js";

const previews = [
    ["cloudy", "Cloudy"], ["sunny", "Sunny"], ["rain", "Rain"], ["fog", "Fog"],
    ["storm", "Storm"], ["snow", "Snow"], ["night", "Night"]
];

export function WeatherIcon({ condition, size = 28 }) {
    const { Icon, label } = conditions[condition];
    return <Icon size={size} className={`weather-icon icon-${condition}`} aria-label={label} role="img" />;
}

function Atmosphere({ condition }) {
    return <div className={`atmosphere fx-${condition}`} aria-hidden="true">
        {Array.from({ length: 16 }, (_, index) => <i key={index} style={{
            "--x": `${(index * 37) % 100}%`,
            "--y": `${(index * 29) % 100}%`,
            "--delay": `-${index * 0.43}s`,
            "--speed": index % 4
        }} />)}
    </div>;
}

export function WeatherHero({ place, data, settings, saved, onSave }) {
    const [preview, setPreview] = useState("");
    const { current, daily, timezone } = data;
    const actual = conditionFor(current.weather_code, current.is_day);
    const scene = preview || actual;
    const unit = settings.temperature;
    return <section className="weather-hero" data-scene={scene} aria-label="Current weather">
        {settings.effects && <Atmosphere condition={scene} />}
        <div className="hero-content">
            <div className="hero-top">
                <div><span className="eyebrow"><MapPin size={14} /> {place.current ? "Current location" : place.region || place.country || "Current conditions"}</span>
                    <h1>{place.current && place.name === "Current location" ? "Weather near you" : place.name}</h1></div>
                <button className="hero-save icon-button" aria-label={saved ? "Remove saved location" : "Save location"} aria-pressed={saved} onClick={onSave}>
                    <Star fill={saved ? "currentColor" : "none"} />
                </button>
            </div>
            <div className="hero-reading">
                <div><div className="hero-temperature">{degrees(current.temperature_2m, unit)}<span>{unit}</span></div>
                    <p className="hero-condition">{conditions[actual].label}</p></div>
                <WeatherIcon condition={scene} size={94} />
            </div>
            <div className="hero-meta">
                <span>Feels like <strong>{degrees(current.apparent_temperature, unit)}</strong></span>
                <span><ArrowUp size={14} /> {degrees(daily.temperature_2m_max[0], unit)}</span>
                <span><ArrowDown size={14} /> {degrees(daily.temperature_2m_min[0], unit)}</span>
                <span>{localTime(current.time, timezone)}</span>
            </div>
            {settings.effects && <div className="effects-preview" role="group" aria-label="Preview weather effects">
                <button aria-pressed={!preview} onClick={() => setPreview("")}>Live</button>
                {previews.map(([key, label]) => <button key={key} aria-pressed={preview === key} onClick={() => setPreview(key)}>{label}</button>)}
            </div>}
        </div>
    </section>;
}

export function upcoming(data, limit = 24) {
    const { current, hourly } = data;
    const start = hourly.time.findIndex((time) => time >= current.time);
    if (start < 0) return [];
    return hourly.time.slice(start, start + limit).map((time, offset) => {
        const index = start + offset;
        return {
            time,
            temperature: hourly.temperature_2m[index],
            condition: conditionFor(hourly.weather_code[index], hourly.is_day[index]),
            precipitation: hourly.precipitation_probability[index],
            wind: hourly.wind_speed_10m[index]
        };
    });
}

export function HourlyForecast({ data, unit }) {
    return <section className="panel">
        <div className="panel-heading"><h2><Clock3 /> Hourly forecast</h2><span>Next 24 hours</span></div>
        <ul className="hourly-list" tabIndex={0} aria-label="Hourly temperatures and precipitation">
            {upcoming(data).map((slot) => <li key={slot.time}>
                <time>{localTime(slot.time, data.timezone, { hour: "numeric" })}</time>
                <WeatherIcon condition={slot.condition} />
                <strong>{degrees(slot.temperature, unit)}</strong>
                <span className="rain-value">{Number.isFinite(slot.precipitation) ? `${slot.precipitation}%` : "—"}</span>
            </li>)}
        </ul>
    </section>;
}

export function DailyForecast({ data, unit, limit }) {
    const { daily, timezone } = data;
    const lows = daily.temperature_2m_min.slice(0, limit).filter(Number.isFinite);
    const highs = daily.temperature_2m_max.slice(0, limit).filter(Number.isFinite);
    const min = Math.min(...lows);
    const spread = Math.max(1, Math.max(...highs) - min);
    return <section className="panel daily-panel">
        <div className="panel-heading"><h2><CalendarDays /> {limit}-day {limit === 10 ? "forecast" : "outlook"}</h2><span>{unit === "C" ? "°C" : "°F"}</span></div>
        <ul className="day-list">
            {daily.time.slice(0, limit).map((time, index) => {
                const low = daily.temperature_2m_min[index];
                const high = daily.temperature_2m_max[index];
                const chance = daily.precipitation_probability_max[index];
                return <li className="day-row" key={time}>
                    <strong>{index === 0 ? "Today" : localTime(time, timezone, { weekday: "short" })}</strong>
                    <WeatherIcon condition={conditionFor(daily.weather_code[index])} size={24} />
                    <span className="rain-value">{Number.isFinite(chance) ? `${chance}%` : "—"}</span>
                    <span className="day-low">{degrees(low, unit)}</span>
                    <span className="range-track" aria-hidden="true">
                        {Number.isFinite(low) && Number.isFinite(high) && <i style={{ left: `${(low - min) / spread * 100}%`, width: `${(high - low) / spread * 100}%` }} />}
                    </span>
                    <strong>{degrees(high, unit)}</strong>
                </li>;
            })}
        </ul>
    </section>;
}

export function getAdvisories(data) {
    const slots = upcoming(data, 12);
    const highWind = data.current.wind_gusts_10m >= 55 || slots.some((slot) => slot.wind >= 40);
    const wet = slots.find((slot) => slot.precipitation >= 60);
    const storm = slots.find((slot) => slot.condition === "storm");
    return [
        ...(storm ? [{ id: "storm", label: "Thunderstorms possible", detail: `Forecast near ${localTime(storm.time, data.timezone)}.` }] : []),
        ...(highWind ? [{ id: "wind", label: "Strong gusts", detail: "Use caution on exposed routes." }] : []),
        ...(wet ? [{ id: "rain", label: "Rain likely", detail: `${wet.precipitation}% precipitation chance near ${localTime(wet.time, data.timezone)}.` }] : [])
    ];
}

export function OutdoorWindows({ data, unit }) {
    const slots = upcoming(data, 24);
    const outdoor = slots.find((slot) => Number.isFinite(slot.precipitation) && slot.precipitation <= 25 &&
        Number.isFinite(slot.wind) && slot.wind < 30 && !["storm", "snow"].includes(slot.condition) &&
        slot.time >= data.daily.sunrise[0] && slot.time < data.daily.sunset[0]);
    const commute = slots.find((slot) => slot.precipitation >= 40);
    return <section className="panel">
        <div className="panel-heading"><h2><Compass /> Outdoor &amp; commute windows</h2></div>
        <div className="windows-grid">
            <div><Sun /><strong>Outdoor</strong><span>{outdoor ? `${localTime(outdoor.time, data.timezone)} · ${degrees(outdoor.temperature, unit)} · ${outdoor.precipitation}% precip.` : "No dry, calm daylight window today"}</span></div>
            <div><Droplets /><strong>Commute</strong><span>{commute ? `Pack rain gear by ${localTime(commute.time, data.timezone)}` : "No rain window flagged in the next 24 hours"}</span></div>
        </div>
    </section>;
}

function Metric({ Icon, label, value, note }) {
    return <article className="panel metric">
        <h3><Icon size={18} /> {label}</h3><strong>{value}</strong>{note && <span>{note}</span>}
    </article>;
}

export function Metrics({ data, settings }) {
    const { current, daily, airQuality, timezone, hourly } = data;
    const hour = Math.max(0, hourly.time.findLastIndex((time) => time <= current.time));
    const uv = hourly.uv_index[hour];
    const visibility = hourly.visibility[hour];
    const aqLabel = airQuality <= 50 ? "Good" : airQuality <= 100 ? "Moderate"
        : airQuality <= 150 ? "Unhealthy for sensitive groups" : airQuality <= 200 ? "Unhealthy"
        : airQuality <= 300 ? "Very unhealthy" : "Hazardous";
    return <section className="metrics-grid" aria-label="Weather details">
        <Metric Icon={Wind} label="Air quality" value={airQuality ?? "—"} note={airQuality !== null ? `US AQI · ${aqLabel}` : "Unavailable"} />
        <Metric Icon={Sun} label="UV index" value={Number.isFinite(uv) ? Math.round(uv) : "—"} note={Number.isFinite(daily.uv_index_max[0]) ? `Peak ${Math.round(daily.uv_index_max[0])} today` : ""} />
        <Metric Icon={Wind} label="Wind" value={wind(current.wind_speed_10m, settings.wind)} note={`Gusts ${wind(current.wind_gusts_10m, settings.wind)}`} />
        <article className="panel metric daylight"><h3><Sunrise size={18} /> Daylight</h3>
            <span><Sunrise size={15} /> Sunrise <strong>{localTime(daily.sunrise[0], timezone)}</strong></span>
            <span><Sunset size={15} /> Sunset <strong>{localTime(daily.sunset[0], timezone)}</strong></span>
        </article>
        <Metric Icon={Droplets} label="Humidity" value={Number.isFinite(current.relative_humidity_2m) ? `${current.relative_humidity_2m}%` : "—"} />
        <Metric Icon={Eye} label="Visibility" value={Number.isFinite(visibility) ? `${(visibility / 1000).toFixed(1)} km` : "—"} />
        <Metric Icon={Gauge} label="Pressure" value={Number.isFinite(current.pressure_msl) ? `${Math.round(current.pressure_msl)} hPa` : "—"} />
    </section>;
}
