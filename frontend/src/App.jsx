import { useEffect, useRef, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");

async function requestJson(path, signal) {
    const response = await fetch(`${API_BASE}${path}`, { signal });
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(body.error || "The request could not be completed.");
    }

    return body;
}

function weatherSymbol(icon = "") {
    const code = icon.slice(0, 2);
    const symbols = {
        "01": "☀️",
        "02": "🌤️",
        "03": "⛅",
        "04": "☁️",
        "09": "🌧️",
        10: "🌦️",
        11: "⛈️",
        13: "❄️",
        50: "🌫️"
    };

    return symbols[code] || "🌤️";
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

function formatDay(dateKey, index) {
    if (index === 0) return "Today";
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

    const dailyForecast = getDailyForecast(forecast, weather?.timezone || 0);

    return (
        <div className="app-shell">
            <header className="topbar">
                <a className="brand" href="#top" aria-label="Weatherline home">
                    <span className="brand-mark" aria-hidden="true">w</span>
                    <span>weatherline</span>
                </a>
                <div className="topbar-note"><span className="status-dot" /> Live conditions</div>
            </header>

            <main id="top" className="page-content">
                <section className="intro-row">
                    <div>
                        <p className="eyebrow">YOUR DAY, IN CLEARER VIEW</p>
                        <h1>Weather, without<br />the guesswork.</h1>
                    </div>
                    <p className="intro-copy">A thoughtful look at what’s happening outside, wherever you are.</p>
                </section>

                <section className="search-panel" aria-label="Search for a city">
                    <form className="search-form" onSubmit={handleSubmit}>
                        <label className="search-label" htmlFor="city-search">Find a place</label>
                        <div className="search-control">
                            <span className="search-icon" aria-hidden="true">⌕</span>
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
                                            <span className="suggestion-pin" aria-hidden="true">⌖</span>
                                            <span>{suggestionLabel(suggestion)}</span>
                                            <span className="suggestion-arrow" aria-hidden="true">↗</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {suggestionError && <p className="suggestion-error">{suggestionError}</p>}
                    </form>
                    <div className="search-hint"><span>↵</span> Search by city name</div>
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

                <section className="current-card" aria-label="Current weather">
                    {loading && !weather ? (
                        <div className="loading-state"><span className="large-spinner" />Loading current weather…</div>
                    ) : weather ? (
                        <>
                            <div className="current-main">
                                <div className="current-heading">
                                    <div className="location-line">
                                        <span className="location-icon" aria-hidden="true">⌖</span>
                                        <div>
                                            <h2>{weather.city}</h2>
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
                                        <span className="live-pill"><span className="status-dot" /> NOW</span>
                                    </div>
                                </div>
                                <div className="temperature-row">
                                    <div className="temperature">{Math.round(weather.temperature)}<span>°</span></div>
                                    <div className="condition-block">
                                        <span className="condition-symbol" aria-hidden="true">{weatherSymbol(weather.icon)}</span>
                                        <div>
                                            <p className="condition-name">{weather.condition}</p>
                                            <p className="condition-description">{weather.description}</p>
                                        </div>
                                    </div>
                                </div>
                                <p className="feels-line">Feels like {Math.round(weather.feelsLike)}° <span>·</span> H {Math.round(weather.tempMax)}° <span>·</span> L {Math.round(weather.tempMin)}°</p>
                            </div>
                            <div className="current-aside">
                                <div className="daylight-card">
                                    <p className="mini-label">DAYLIGHT</p>
                                    <div className="daylight-times">
                                        <div><span className="sunrise-icon">↑</span><span><small>Sunrise</small><strong>{formatClock(weather.sunrise, weather.timezone)}</strong></span></div>
                                        <div><span className="sunset-icon">↓</span><span><small>Sunset</small><strong>{formatClock(weather.sunset, weather.timezone)}</strong></span></div>
                                    </div>
                                </div>
                                <p className="updated-note">Local time <strong>{new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date((Date.now() / 1000 + weather.timezone) * 1000))}</strong></p>
                            </div>
                        </>
                    ) : !error ? (
                        <div className="loading-state">Search for a city to see its weather.</div>
                    ) : null}
                </section>

                {weather && (
                    <section className="details-section" aria-label="Weather details">
                        <div className="section-heading">
                            <div><p className="eyebrow">AT A GLANCE</p><h2>Today’s details</h2></div>
                            <span className="section-caption">A few things worth knowing</span>
                        </div>
                        <div className="detail-grid">
                            <DetailCard icon="◌" label="Humidity" value={`${weather.humidity}%`} note="Moisture in the air" />
                            <DetailCard icon="↗" label="Wind" value={`${weather.windSpeed} m/s`} note={`${weather.windDirection ?? "—"}° direction`} />
                            <DetailCard icon="◉" label="Visibility" value={`${(weather.visibility / 1000).toFixed(1)} km`} note="Horizontal range" />
                            <DetailCard icon="⌁" label="Pressure" value={`${weather.pressure} hPa`} note={`${weather.cloudCoverage}% cloud cover`} />
                        </div>
                    </section>
                )}

                <section className="forecast-section" aria-label="Five-day forecast">
                    <div className="section-heading">
                        <div><p className="eyebrow">LOOKING AHEAD</p><h2>Five-day forecast</h2></div>
                        <span className="section-caption">Three-hour readings, grouped by day</span>
                    </div>
                    {forecastError && <p className="forecast-message">{forecastError}</p>}
                    {loading && !forecast.length ? (
                        <div className="forecast-loading">Gathering the next few days…</div>
                    ) : dailyForecast.length > 0 ? (
                        <div className="forecast-grid">
                            {dailyForecast.map(([date, day], index) => (
                                <article className={`forecast-card ${index === 0 ? "forecast-card-today" : ""}`} key={date}>
                                    <p className="forecast-day">{formatDay(date, index)}</p>
                                    <span className="forecast-symbol" aria-hidden="true">{weatherSymbol(day.entry.weather[0]?.icon)}</span>
                                    <p className="forecast-condition">{day.entry.weather[0]?.main || "Forecast"}</p>
                                    <div className="forecast-temps"><strong>{Math.round(day.high)}°</strong><span>{Math.round(day.low)}°</span></div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="forecast-loading">Search for a city to load its forecast.</div>
                    )}
                </section>
            </main>

            <footer className="footer">
                <span>weatherline <span className="footer-dot">·</span> A little more prepared.</span>
                <span>Weather data provided by OpenWeather</span>
            </footer>
        </div>
    );
}

function DetailCard({ icon, label, value, note }) {
    return (
        <article className="detail-card">
            <div className="detail-card-top"><span className="detail-icon" aria-hidden="true">{icon}</span><span className="detail-label">{label}</span></div>
            <strong className="detail-value">{value}</strong>
            <span className="detail-note">{note}</span>
        </article>
    );
}

export default App;
