import React, { useEffect, useRef, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

async function requestJson(path, signal) {
    const response = await fetch(`${API_BASE}${path}`, { signal });
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(body.error || "The request could not be completed.");
    }

    return body;
}

function WeatherIcon({ icon = "", size = 42 }) {
    const code = icon.slice(0, 2);
    let artwork;

    if (code === "01") {
        artwork = <><circle cx="32" cy="32" r="10" /><path d="M32 5v9m0 36v9M5 32h9m36 0h9M13 13l7 7m24 24 7 7m0-38-7 7m-24 24-7 7" /></>;
    } else if (code === "02") {
        artwork = <><circle cx="23" cy="22" r="8" /><path d="M23 7v4m0 22v4M8 22h4m22 0h4m-26-11 3 3m16 16 3 3m0-22-3 3m-16 16-3 3M18 47h29a9 9 0 0 0 0-18 14 14 0 0 0-26-2 10 10 0 0 0-3 20Z" /></>;
    } else if (code === "03" || code === "04") {
        artwork = <><path d="M15 43h32a10 10 0 0 0 0-20 15 15 0 0 0-28-2 11 11 0 0 0-4 22Z" />{code === "04" && <path d="M12 51h33" />}</>;
    } else if (code === "09" || code === "10") {
        artwork = <><path d="M15 36h32a10 10 0 0 0 0-20 15 15 0 0 0-28-2 11 11 0 0 0-4 22Z" /><path d="m22 43-3 7m15-7-3 7m15-7-3 7" /></>;
    } else if (code === "11") {
        artwork = <><path d="M15 35h32a10 10 0 0 0 0-20 15 15 0 0 0-28-2 11 11 0 0 0-4 22Z" /><path d="m34 34-8 12h8l-3 11 12-16h-9l4-7" /></>;
    } else if (code === "13") {
        artwork = <><path d="M32 9v46m-20-35 40 24m0-24L12 44m14-29 6 6 6-6m-12 31 6-6 6 6m14-22-8 1 2-8m-34 8 8 1-2-8m34 30-8-1 2 8m-34-8 8-1-2 8" /></>;
    } else if (code === "50") {
        artwork = <><path d="M12 21h40M7 32h43M13 43h39" /><path d="m15 16 5 5-5 5m20 1 5 5-5 5m-18 1 5 5-5 5" /></>;
    } else {
        artwork = <><circle cx="32" cy="32" r="10" /><path d="M32 5v9m0 36v9M5 32h9m36 0h9M13 13l7 7m24 24 7 7m0-38-7 7m-24 24-7 7" /></>;
    }

    return <svg className="weather-svg" width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{artwork}</svg>;
}

function UiIcon({ name, size = 18 }) {
    const paths = {
        search: <><circle cx="10.8" cy="10.8" r="6.4" /><path d="m16 16 4.5 4.5" /></>,
        pin: <><path d="M19 10.2c0 5.2-7 11.2-7 11.2S5 15.4 5 10.2a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.2" /></>,
        arrow: <><path d="M7 17 17 7M8 7h9v9" /></>,
        sunrise: <><path d="M4 19h16M6 15a6 6 0 0 1 12 0M12 3v3m-8 1 2 2m12-2-2 2" /><path d="m9 12 3-3 3 3" /></>,
        sunset: <><path d="M4 19h16M6 15a6 6 0 0 1 12 0M12 3v3m-8 1 2 2m12-2-2 2" /><path d="m9 11 3 3 3-3" /></>,
        humidity: <><path d="M12 3c-2.5 4-6 7.4-6 11a6 6 0 0 0 12 0c0-3.6-3.5-7-6-11Z" /><path d="M9 15a3 3 0 0 0 3 3" /></>,
        wind: <><path d="M3 8h12a3 3 0 1 0-3-3M3 12h17a3 3 0 1 1-3 3M3 16h10a3 3 0 1 1-3 3" /></>,
        visibility: <><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></>,
        pressure: <><path d="M4 17a8 8 0 1 1 16 0" /><path d="m12 13 4-4M5 17h14" /><circle cx="12" cy="13" r="1" /></>
    };

    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function formatClock(timestamp, timezoneOffset) {
    if (!timestamp) return "—";
    return new Date((timestamp + timezoneOffset) * 1000)
        .toISOString()
        .slice(11, 16);
}

function getDailyForecast(entries, timezoneOffset = 0) {
    const days = new Map();

    entries.forEach((entry) => {
        const localDate = new Date((entry.dt + timezoneOffset) * 1000);
        const dateKey = localDate.toISOString().slice(0, 10);
        const hour = localDate.getUTCHours();
        const current = days.get(dateKey);

        if (!current) {
            days.set(dateKey, { entry, hour, low: entry.main.temp_min, high: entry.main.temp_max });
            return;
        }

        current.low = Math.min(current.low, entry.main.temp_min);
        current.high = Math.max(current.high, entry.main.temp_max);
        if (Math.abs(hour - 12) < Math.abs(current.hour - 12)) {
            current.entry = entry;
            current.hour = hour;
        }
    });

    return Array.from(days.entries()).slice(0, 5);
}

function formatDay(dateKey, today) {
    if (dateKey === today) return "Today";
    return new Intl.DateTimeFormat("en", {
        weekday: "short",
        timeZone: "UTC"
    }).format(new Date(`${dateKey}T12:00:00Z`));
}

function suggestionLabel(suggestion) {
    return [suggestion.name, suggestion.state, suggestion.country].filter(Boolean).join(", ");
}

function App() {
    const [query, setQuery] = useState("");
    const [favorites, setFavorites] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem("weatherline:favorites") || "[]");
            return Array.isArray(saved) ? saved.filter((city) => typeof city === "string") : [];
        } catch {
            return [];
        }
    });
    const [weather, setWeather] = useState(null);
    const [forecast, setForecast] = useState([]);
    const [suggestions, setSuggestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState("");
    const [forecastError, setForecastError] = useState("");
    const [suggestionError, setSuggestionError] = useState("");
    const [activeCity, setActiveCity] = useState("Kolkata");
    const [showSuggestions, setShowSuggestions] = useState(false);
    const loadRequestId = useRef(0);

    async function loadCity(city) {
        const cleanCity = city.trim();
        if (!cleanCity) return;

        const requestId = ++loadRequestId.current;
        setLoading(true);
        setError("");
        setForecastError("");
        setSuggestionError("");
        setActiveCity(cleanCity);
        setQuery(cleanCity);
        setSuggestions([]);
        setShowSuggestions(false);

        const [weatherResult, forecastResult] = await Promise.allSettled([
            requestJson(`/weather?city=${encodeURIComponent(cleanCity)}`),
            requestJson(`/forecast?city=${encodeURIComponent(cleanCity)}`)
        ]);

        if (requestId !== loadRequestId.current) return;

        if (weatherResult.status === "fulfilled") {
            setWeather(weatherResult.value);
        } else {
            setWeather(null);
            setError(weatherResult.reason.message || "Could not load weather.");
        }

        if (forecastResult.status === "fulfilled") {
            setForecast(forecastResult.value);
        } else {
            setForecast([]);
            setForecastError("Forecast is temporarily unavailable.");
        }

        setLoading(false);
    }

    useEffect(() => {
        loadCity("Kolkata");
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem("weatherline:favorites", JSON.stringify(favorites));
        } catch {
            // Weather search still works when browser storage is unavailable.
        }
    }, [favorites]);

    useEffect(() => {
        const search = query.trim();
        if (search.length < 2 || search === activeCity) {
            setSuggestions([]);
            setSuggestionError("");
            setSearching(false);
            return undefined;
        }

        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            setSearching(true);
            setSuggestionError("");
            try {
                const results = await requestJson(`/cities?q=${encodeURIComponent(search)}`, controller.signal);
                setSuggestions(results);
                setShowSuggestions(true);
            } catch (requestError) {
                if (requestError.name !== "AbortError") {
                    setSuggestions([]);
                    setSuggestionError(requestError.message || "Could not search cities.");
                }
            } finally {
                if (!controller.signal.aborted) setSearching(false);
            }
        }, 250);

        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [query, activeCity]);

    function handleSubmit(event) {
        event.preventDefault();
        loadCity(query);
    }

    function handleSuggestion(suggestion) {
        loadCity(suggestionLabel(suggestion));
    }

    function toggleFavorite() {
        setFavorites((current) => current.includes(activeCity)
            ? current.filter((city) => city !== activeCity)
            : [...current, activeCity]);
    }

    const timezone = weather?.timezone ?? 0;
    const today = new Date(Date.now() + timezone * 1000).toISOString().slice(0, 10);
    const dailyForecast = getDailyForecast(forecast, timezone);
    const nextReadings = forecast.slice(0, 8);
    const sky = weather?.icon?.endsWith("n") ? "night"
        : /^(09|10|11)/.test(weather?.icon ?? "") ? "rain"
        : "day";

    return (
        <div className="app-shell">
            <header className="topbar">
                <a className="brand" href="#top" aria-label="Weatherline home">
                    <span className="brand-mark" aria-hidden="true">w</span>
                    <span>weatherline</span>
                </a>
            </header>

            <main id="top" className="page-content">
                <section className="search-panel" aria-label="Search for a city">
                    <form className="search-form" onSubmit={handleSubmit}>
                        <label className="search-label" htmlFor="city-search">City</label>
                        <div className="search-control">
                            <span className="search-icon"><UiIcon name="search" size={18} /></span>
                            <input
                                id="city-search"
                                value={query}
                                onChange={(event) => {
                                    setQuery(event.target.value);
                                    setShowSuggestions(true);
                                }}
                                onFocus={() => setShowSuggestions(true)}
                                onBlur={() => window.setTimeout(() => setShowSuggestions(false), 150)}
                                placeholder="Search city or town"
                                autoComplete="off"
                                aria-autocomplete="list"
                                aria-controls="city-suggestions"
                            />
                            {searching && <span className="search-spinner" aria-label="Searching" />}
                            <button className="search-button" type="submit" disabled={loading}>
                                {loading ? "Loading…" : "Search"}
                            </button>
                        </div>
                        {showSuggestions && suggestions.length > 0 && (
                            <ul className="suggestions" id="city-suggestions" role="listbox">
                                {suggestions.map((suggestion) => (
                                    <li key={`${suggestion.latitude}-${suggestion.longitude}`} role="option" aria-selected="false">
                                        <button type="button" onMouseDown={() => handleSuggestion(suggestion)}>
                                            <span className="suggestion-pin"><UiIcon name="pin" size={16} /></span>
                                            <span>{suggestionLabel(suggestion)}</span>
                                            <span className="suggestion-arrow"><UiIcon name="arrow" size={14} /></span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {suggestionError && <p className="suggestion-error">{suggestionError}</p>}
                    </form>
                </section>

                {favorites.length > 0 && (
                    <section className="favorites-row" aria-label="Saved cities">
                        <span className="favorites-label">SAVED PLACES</span>
                        <div className="favorite-list">
                            {favorites.map((city) => (
                                <button className="favorite-chip" type="button" key={city} onClick={() => loadCity(city)}>
                                    <span aria-hidden="true">★</span>{city}
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {error && (
                    <div className="error-banner" role="alert">
                        <span>We couldn’t load {activeCity}.</span>
                        <span>{error}</span>
                        <button type="button" onClick={() => loadCity(activeCity)}>Try again</button>
                    </div>
                )}

                <section className="current-card" data-sky={sky} aria-label="Current weather">
                    {loading && !weather ? (
                        <div className="loading-state"><span className="large-spinner" />Loading current weather…</div>
                    ) : weather ? (
                        <>
                            <div className="current-main">
                                <div className="current-heading">
                                    <div className="location-line">
                                        <span className="location-icon"><UiIcon name="pin" size={19} /></span>
                                        <div>
                                            <h1>{weather.city}</h1>
                                            <p>{weather.country} <span className="location-separator">·</span> Current weather</p>
                                        </div>
                                    </div>
                                    <div className="current-actions">
                                        <button
                                            className={`favorite-toggle ${favorites.includes(activeCity) ? "is-favorite" : ""}`}
                                            type="button"
                                            aria-pressed={favorites.includes(activeCity)}
                                            onClick={toggleFavorite}
                                        >
                                            {favorites.includes(activeCity) ? "★ Saved" : "☆ Save place"}
                                        </button>
                                    </div>
                                </div>
                                <div className="temperature-row">
                                    <div className="temperature">{Math.round(weather.temperature)}<span>°</span></div>
                                    <div className="condition-block">
                                        <span className="condition-symbol"><WeatherIcon icon={weather.icon} size={48} /></span>
                                        <p className="condition-name">{weather.description || weather.condition}</p>
                                    </div>
                                </div>
                                <p className="feels-line">Feels like {Math.round(weather.feelsLike)}° <span>·</span> H {Math.round(weather.tempMax)}° <span>·</span> L {Math.round(weather.tempMin)}°</p>
                            </div>
                            <div className="current-aside">
                                <div className="daylight-card">
                                    <p className="mini-label">DAYLIGHT</p>
                                    <div className="daylight-times">
                                        <div><span className="sunrise-icon"><UiIcon name="sunrise" size={19} /></span><span><small>Sunrise</small><strong>{formatClock(weather.sunrise, weather.timezone)}</strong></span></div>
                                        <div><span className="sunset-icon"><UiIcon name="sunset" size={19} /></span><span><small>Sunset</small><strong>{formatClock(weather.sunset, weather.timezone)}</strong></span></div>
                                    </div>
                                </div>
                                <p className="updated-note">Local time <strong>{new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date((Date.now() / 1000 + weather.timezone) * 1000))}</strong></p>
                            </div>
                        </>
                    ) : !error ? (
                        <div className="loading-state">Search for a city to see its weather.</div>
                    ) : null}
                </section>

                {nextReadings.length > 0 && (
                    <section className="short-forecast" aria-labelledby="short-forecast-title">
                        <h2 id="short-forecast-title">Next 24 hours{!weather && " (UTC)"}</h2>
                        <ul className="short-forecast-list" tabIndex={0} aria-label="Forecast in three-hour steps">
                            {nextReadings.map((entry) => {
                                const condition = entry.weather[0];
                                const rainChance = Math.round(entry.pop * 100);

                                return (
                                    <li key={entry.dt} className="short-forecast-reading">
                                        <span>{formatClock(entry.dt, timezone)}</span>
                                        <WeatherIcon icon={condition?.icon} size={32} />
                                        <strong>{Math.round(entry.main.temp)}°</strong>
                                        <span className="short-forecast-condition">{condition?.main}</span>
                                        {rainChance > 0 && <span className="rain-chance">{rainChance}% precip.</span>}
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}

                <section className="forecast-section" aria-label="Five-day forecast">
                    <div className="section-heading">
                        <h2>Five-day forecast</h2>
                    </div>
                    {forecastError && <p className="forecast-message">{forecastError}</p>}
                    {loading && !forecast.length ? (
                        <div className="forecast-loading">Gathering the next few days…</div>
                    ) : dailyForecast.length > 0 ? (
                        <div className="forecast-grid">
                            {dailyForecast.map(([date, day]) => (
                                <article className={`forecast-card ${date === today ? "forecast-card-today" : ""}`} key={date}>
                                    <p className="forecast-day">{formatDay(date, today)}</p>
                                    <span className="forecast-symbol"><WeatherIcon icon={day.entry.weather[0]?.icon} size={34} /></span>
                                    <p className="forecast-condition">{day.entry.weather[0]?.main || "Forecast"}</p>
                                    <div className="forecast-temps"><strong>{Math.round(day.high)}°</strong><span>{Math.round(day.low)}°</span></div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="forecast-loading">Search for a city to load its forecast.</div>
                    )}
                </section>

                {weather && (
                    <section className="details-section" aria-label="Weather details">
                        <div className="section-heading">
                            <h2>Weather details</h2>
                        </div>
                        <div className="detail-grid">
                            <DetailCard icon="humidity" label="Humidity" value={`${weather.humidity}%`} />
                            <DetailCard icon="wind" label="Wind" value={`${weather.windSpeed} m/s`} note={`${weather.windDirection ?? "—"}° direction`} />
                            <DetailCard icon="visibility" label="Visibility" value={`${(weather.visibility / 1000).toFixed(1)} km`} />
                            <DetailCard icon="pressure" label="Pressure" value={`${weather.pressure} hPa`} note={`${weather.cloudCoverage}% cloud cover`} />
                        </div>
                    </section>
                )}
            </main>

            <footer className="footer">
                <span>Weather data provided by OpenWeather</span>
            </footer>
        </div>
    );
}

function DetailCard({ icon, label, value, note }) {
    return (
        <article className="detail-card">
            <div className="detail-card-top"><span className="detail-icon"><UiIcon name={icon} size={15} /></span><span className="detail-label">{label}</span></div>
            <strong className="detail-value">{value}</strong>
            {note && <span className="detail-note">{note}</span>}
        </article>
    );
}

export default App;
