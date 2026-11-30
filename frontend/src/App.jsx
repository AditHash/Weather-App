import React, { useEffect, useRef, useState } from "react";
import { Bell, BellRing, CloudSun, Crosshair, MapPin, Radar as RadarIcon, Search, X } from "lucide-react";
import { DailyForecast, getAdvisories, HourlyForecast, Metrics, OutdoorWindows, WeatherHero, WeatherIcon } from "./Forecast.jsx";
import Radar from "./Radar.jsx";
import { conditionFor, degrees, forgetGps, locateCity, readStorage, request, saveStorage } from "./weather.js";

const home = { id: "5391959", name: "San Francisco", region: "California", country: "United States", latitude: 37.7749, longitude: -122.4194 };
const defaults = { temperature: "C", wind: "km/h", effects: true, rain: true, windAlert: true, storm: true };

function approximateLocation(place) {
    if (!place.current) return place;
    const latitude = Number(place.latitude.toFixed(2));
    const longitude = Number(place.longitude.toFixed(2));
    return { ...place, id: `gps:${latitude.toFixed(2)},${longitude.toFixed(2)}`, latitude, longitude };
}
const pages = [
    { id: "home", label: "Home", Icon: CloudSun },
    { id: "forecast", label: "Forecast", Icon: RadarIcon },
    { id: "locations", label: "Locations", Icon: MapPin },
    { id: "settings", label: "Preferences", Icon: Bell }
];

function placeLabel(place) {
    return [place.region, place.country].filter(Boolean).join(", ");
}

function activePage() {
    const hash = window.location.hash.slice(1);
    return pages.some((page) => page.id === hash) ? hash : "home";
}

function Navigation({ active }) {
    return <nav className="navigation" aria-label="Primary navigation">
        {pages.map(({ id, label, Icon }) => <a key={id} href={`#${id}`} aria-current={active === id ? "page" : undefined}><Icon size={19} />{label}</a>)}
    </nav>;
}

function CitySearch({ onSelect }) {
    const [query, setQuery] = useState("");
    const [search, setSearch] = useState({ loading: false, places: [], error: "" });
    const [open, setOpen] = useState(false);
    const [searchAttempt, setSearchAttempt] = useState(0);
    const searchInput = useRef(null);
    const value = query.trim();

    useEffect(() => {
        if (!open || value.length < 2) return undefined;
        const controller = new AbortController();
        let timeout;
        const debounce = setTimeout(async () => {
            timeout = setTimeout(() => {
                controller.abort();
                setSearch({ loading: false, places: [], error: "City search took too long." });
            }, 10000);
            try {
                const places = await request("places", { q: value }, controller.signal);
                if (!Array.isArray(places)) throw new Error("Invalid city search response");
                if (!controller.signal.aborted) setSearch({ loading: false, places, error: "" });
            } catch {
                if (!controller.signal.aborted) {
                    setSearch({ loading: false, places: [], error: "Couldn’t search for cities." });
                }
            } finally {
                clearTimeout(timeout);
            }
        }, 250);
        return () => {
            clearTimeout(debounce);
            clearTimeout(timeout);
            controller.abort();
        };
    }, [value, open, searchAttempt]);

    function retrySearch() {
        searchInput.current.focus();
        setSearch({ loading: true, places: [], error: "" });
        setSearchAttempt((attempt) => attempt + 1);
    }

    function select(place) {
        onSelect(place);
        setQuery("");
        setOpen(false);
    }

    return <div className="city-search" onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
        <form onSubmit={(event) => {
            event.preventDefault();
            if (search.places[0]) select(search.places[0]);
        }}>
            <Search size={18} />
            <input ref={searchInput} aria-label="Search cities" placeholder="Search for a city" maxLength={100} value={query}
                onFocus={() => {
                    if (!open && value.length >= 2) setSearch({ loading: true, places: [], error: "" });
                    setOpen(true);
                }}
                onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
                onChange={(event) => {
                    if (event.target.value.trim() !== value) setSearch({ loading: event.target.value.trim().length >= 2, places: [], error: "" });
                    setQuery(event.target.value);
                    setOpen(true);
                }} />
            {query && <button className="icon-button clear-search" type="button" aria-label="Clear city search" onClick={() => {
                setQuery("");
                setOpen(false);
            }}><X size={16} /></button>}
        </form>
        {open && value.length >= 2 && <div className="results">
            {search.loading ? <p role="status">Searching…</p>
                : search.error ? <div className="search-error"><p role="status">{search.error}</p>
                    <button type="button" onClick={retrySearch}>Retry</button></div>
                : search.places.length ? <ul>{search.places.map((place) => (
                    <li key={place.id}><button onClick={() => select(place)}><strong>{place.name}</strong><span>{placeLabel(place)}</span></button></li>
                ))}</ul> : <p role="status">No cities found.</p>}
        </div>}
    </div>;
}

function SavedPlaces({ places, selected, onSelect, onRemove, readings, unit, expanded = false }) {
    return <section className={expanded ? "panel locations-panel" : "sidebar-places"}>
        <div className="panel-heading"><h2>{expanded ? "Saved locations" : "Locations"}</h2></div>
        {places.length ? <ul className="place-list">{places.map((place) => {
            const current = readings[place.id];
            return <li key={place.id} className={place.id === selected.id ? "selected" : ""}>
                <button className="place-select" aria-pressed={place.id === selected.id} onClick={() => onSelect(place)}>
                    {current ? <WeatherIcon condition={conditionFor(current.weather_code, current.is_day)} size={22} /> : <MapPin size={19} />}
                    <span><strong>{place.name}</strong><small>{placeLabel(place) || (place.current ? "GPS location" : "")}</small></span>
                    {current && <b>{degrees(current.temperature_2m, unit)}</b>}
                </button>
                {expanded && <button className="icon-button remove-place" aria-label={`Remove ${place.name}`} onClick={() => onRemove(place.id)}><X size={17} /></button>}
            </li>;
        })}</ul> : <p className="inline-status">No saved locations.</p>}
    </section>;
}

function SelectedPlace({ place, data, unit, saved, onSave }) {
    const reading = data?.current;
    return <section className="panel selected-place">
        <div>
            <span>{place.current ? "Current location" : "Selected location"}</span>
            <h2>{place.name}</h2>
        </div>
        {reading && <div className="selected-reading">
            <WeatherIcon condition={conditionFor(reading.weather_code, reading.is_day)} />
            <strong>{degrees(reading.temperature_2m, unit)}</strong>
        </div>}
        <button className="primary-button" aria-pressed={saved} onClick={onSave}>{saved ? "Saved" : "Save"}</button>
    </section>;
}

function Advisories({ alerts = [], available = true }) {
    return <section className="panel advisory-panel">
        <div className="panel-heading"><h2><BellRing /> Forecast advisories</h2></div>
        {alerts.length ? alerts.map((alert) => <div className="advisory" key={alert.id}><strong>{alert.label}</strong><span>{alert.detail}</span></div>)
            : <p className="inline-status">{available ? "No advisories in the next 12 hours." : "Forecast unavailable."}</p>}
    </section>;
}

function Preferences({ settings, onChange, alerts, available, permission, onPermission }) {
    return <>
        <Advisories alerts={alerts} available={available} />
        <section className="panel preferences">
            <div className="panel-heading"><h2>Notify me about</h2></div>
            {[
                ["storm", "Thunderstorms"], ["windAlert", "Strong winds"], ["rain", "Commute rain"]
            ].map(([key, label]) => <label className="preference-row" key={key}>
                {label}<input type="checkbox" checked={settings[key]} onChange={(event) => onChange(key, event.target.checked)} />
            </label>)}
            <div className="preference-row"><span>Browser notifications <small>While Skylark is open</small></span>
                {permission === "default" ? <button className="primary-button" onClick={onPermission}>Enable</button>
                    : <span>{permission === "granted" ? "Enabled" : permission === "denied" ? "Blocked in browser" : "Unavailable"}</span>}
            </div>
        </section>
        <section className="panel preferences">
            <div className="panel-heading"><h2>Units &amp; effects</h2></div>
            <label className="preference-row">Temperature<select value={settings.temperature} onChange={(event) => onChange("temperature", event.target.value)}>
                <option value="C">Celsius (°C)</option><option value="F">Fahrenheit (°F)</option>
            </select></label>
            <label className="preference-row">Wind speed<select value={settings.wind} onChange={(event) => onChange("wind", event.target.value)}>
                <option>km/h</option><option>mph</option><option>m/s</option>
            </select></label>
            <label className="preference-row">Live weather effects<input type="checkbox" checked={settings.effects} onChange={(event) => onChange("effects", event.target.checked)} /></label>
        </section>
    </>;
}

export default function App() {
    const [page, setPage] = useState(activePage);
    const [place, setPlace] = useState(() => approximateLocation(readStorage("place", home)));
    const [places, setPlaces] = useState(() => {
        const entries = readStorage("locations", [home]).map(approximateLocation);
        return [...new Map(entries.map((entry) => [entry.id, entry])).values()];
    });
    const [settings, setSettings] = useState(() => ({ ...defaults, ...readStorage("preferences", {}) }));
    const [weather, setWeather] = useState(null);
    const [readings, setReadings] = useState({});
    const [weatherError, setWeatherError] = useState("");
    const [locationError, setLocationError] = useState("");
    const [locating, setLocating] = useState(false);
    const locationAttempt = useRef(0);
    const locationDialog = useRef(null);
    const [reload, setReload] = useState(0);
    const [wide, setWide] = useState(() => matchMedia("(min-width: 1080px)").matches);
    const [permission, setPermission] = useState(() => typeof Notification === "undefined" ? "unavailable" : Notification.permission);

    useEffect(() => {
        saveStorage("locations", places);
    }, [places]);

    useEffect(() => {
        saveStorage("place", place);
    }, [place]);

    useEffect(() => {
        if (!place.current || place.name !== "Current location") return undefined;
        const controller = new AbortController();
        request("nearby", { lat: place.latitude, lon: place.longitude }, controller.signal)
            .then(({ city }) => {
                if (!city || controller.signal.aborted) return;
                const label = { name: `Near ${city.name}`, country: city.country };
                setPlace((active) => active.id === place.id && active.name === "Current location"
                    ? { ...active, ...label } : active);
                setPlaces((saved) => saved.some((entry) => entry.id === place.id && entry.name === "Current location")
                    ? saved.map((entry) => entry.id === place.id && entry.name === "Current location" ? { ...entry, ...label } : entry)
                    : saved);
            })
            .catch(() => {});
        return () => controller.abort();
    }, [place]);

    useEffect(() => {
        const update = () => { setPage(activePage()); window.scrollTo(0, 0); };
        const media = matchMedia("(min-width: 1080px)");
        const resize = (event) => setWide(event.matches);
        window.addEventListener("hashchange", update);
        media.addEventListener("change", resize);
        return () => {
            window.removeEventListener("hashchange", update);
            media.removeEventListener("change", resize);
        };
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        const refresh = () => request("outlook", { lat: place.latitude, lon: place.longitude }, controller.signal)
            .then((data) => {
                setWeather({ id: place.id, data });
                setReadings((current) => ({ ...current, [place.id]: data.current }));
                setWeatherError("");
            })
            .catch((error) => { if (!controller.signal.aborted) setWeatherError(error.message); });
        setWeatherError("");
        refresh();
        const timer = setInterval(refresh, 600_000);
        return () => { controller.abort(); clearInterval(timer); };
    }, [place.id, place.latitude, place.longitude, reload]);

    useEffect(() => {
        if (!places.length) return undefined;
        const controller = new AbortController();
        const refresh = () => {
            for (let start = 0; start < places.length; start += 12) {
                const batch = places.slice(start, start + 12);
                const points = batch.map(({ latitude, longitude }) => `${latitude},${longitude}`).join(";");
                request("readings", { points }, controller.signal).then((results) => {
                    const updated = Object.fromEntries(batch.map(({ id }, index) => [id, results[index]]));
                    setReadings((current) => ({ ...current, ...updated }));
                }).catch(() => {
                    // Saved cities remain selectable if their previews are unavailable.
                });
            }
        };
        refresh();
        const timer = setInterval(refresh, 600_000);
        return () => { controller.abort(); clearInterval(timer); };
    }, [places]);

    const data = weather?.id === place.id ? weather.data : null;
    const alerts = data ? getAdvisories(data) : [];

    useEffect(() => {
        if (!data || permission !== "granted") return undefined;
        let active = true;
        async function notify() {
            for (const alert of getAdvisories(data)) {
                const key = alert.id === "wind" ? "windAlert" : alert.id;
                const day = data.daily.time[0];
                const tag = `notice:${place.id}:${key}`;
                if (!active || !settings[key] || readStorage(tag, "") === day) continue;
                const title = `${place.name} · ${alert.label}`;
                const options = { body: alert.detail, tag };
                try {
                    if ("serviceWorker" in navigator) {
                        await navigator.serviceWorker.register("/weather-notifications.js");
                        const worker = await navigator.serviceWorker.ready;
                        if (!active) return;
                        await worker.showNotification(title, options);
                    } else {
                        new Notification(title, options);
                    }
                    saveStorage(tag, day);
                } catch {
                    // Forecast advisories stay visible when notifications fail.
                }
            }
        }
        notify();
        return () => { active = false; };
    }, [data, permission, place, settings]);

    function choose(place) {
        locationAttempt.current += 1;
        setLocating(false);
        setPlace(place);
        setLocationError("");
        window.location.hash = "home";
    }

    function useLocation() {
        setLocationError("");
        if (!window.isSecureContext) {
            setLocationError("insecure-origin");
            return;
        }
        if (!navigator.geolocation) {
            setLocationError("Location is unavailable in this browser.");
            return;
        }
        if (!readStorage("locationDisclosure", false)) {
            locationDialog.current.showModal();
            return;
        }
        requestLocation();
    }

    function requestLocation() {
        setLocating(true);
        const attempt = ++locationAttempt.current;
        navigator.geolocation.getCurrentPosition(async ({ coords }) => {
            if (attempt !== locationAttempt.current) return;
            const next = approximateLocation({ current: true, latitude: coords.latitude, longitude: coords.longitude });
            const locality = await locateCity(next.latitude, next.longitude).catch(() => null);
            if (attempt !== locationAttempt.current) return;
            const previous = place.id === next.id ? place : { name: "Current location" };
            if (locality) setPlaces((saved) => saved.map((entry) => entry.id === next.id ? { ...entry, ...locality } : entry));
            choose({ ...previous, ...next, ...locality });
        }, (error) => {
            if (attempt !== locationAttempt.current) return;
            setLocating(false);
            setLocationError(error.code === 1 ? "Location access denied." : "Couldn’t determine your location.");
        }, { timeout: 10_000, maximumAge: 60_000 });
    }

    function clearLocation() {
        locationAttempt.current += 1;
        setLocating(false);
        setLocationError("");
        forgetGps();
        setPlaces((saved) => saved.filter((entry) => !entry.current));
        if (place.current) setPlace(home);
    }

    function removePlace(id) {
        setPlaces((saved) => saved.filter((place) => place.id !== id));
    }

    const placeProps = { places, selected: place, onSelect: choose, onRemove: removePlace, readings, unit: settings.temperature };
    const saved = places.some(({ id }) => place.id === id);
    const toggleSaved = () => saved ? removePlace(place.id) : setPlaces((current) => [...current, place]);
    return <>
        <dialog className="location-dialog" ref={locationDialog} aria-labelledby="location-dialog-title" aria-describedby="location-dialog-detail">
            <h2 id="location-dialog-title">Use your location?</h2>
            <p id="location-dialog-detail">Skylark shares your approximate location with weather and map providers and BigDataCloud for the place name. Clear it anytime in Preferences.</p>
            <form method="dialog">
                <button className="location-button" autoFocus>Cancel</button>
                <button className="primary-button" type="button" onClick={() => {
                    saveStorage("locationDisclosure", true);
                    locationDialog.current.close();
                    requestLocation();
                }}>Continue</button>
            </form>
        </dialog>
        <header className="app-header">
            <div className="header-inner">
                <a className="brand" href="#home"><span><CloudSun size={23} /></span>Skylark</a>
                <div className="header-search"><CitySearch onSelect={choose} /></div>
                <button className="primary-button header-location" type="button" onClick={useLocation} disabled={locating} aria-busy={locating}>
                    <Crosshair size={17} aria-hidden="true" /> {locating ? "Locating…" : "Use my location"}
                </button>
                <a className="icon-button header-bell" href="#settings" aria-label="Alerts and preferences"><Bell size={21} /></a>
            </div>
        </header>
        <div className="shell">
            <aside className="desktop-sidebar"><Navigation active={page} /><SavedPlaces {...placeProps} /></aside>
            <main>
                {locationError && <p className="panel inline-status" role="status">
                    {locationError === "insecure-origin"
                        ? import.meta.env.DEV
                            ? <><a href={`http://127.0.0.1:${window.location.port}/`}>Open Skylark on this computer</a> to use GPS, or search for a city.</>
                            : "Open Skylark over HTTPS to use GPS, or search for a city."
                        : locationError}
                </p>}
                {page === "locations" ? <>
                    <h1 className="screen-title">Locations</h1>
                    <section className="panel mobile-search"><CitySearch onSelect={choose} /></section>
                    <SelectedPlace place={place} data={data} unit={settings.temperature} saved={saved} onSave={toggleSaved} />
                    <SavedPlaces {...placeProps} expanded />
                </> : page === "settings" ? <>
                    <h1 className="screen-title">Alerts &amp; preferences</h1>
                    <Preferences settings={settings} alerts={alerts} available={Boolean(data)} permission={permission}
                        onPermission={() => Notification.requestPermission().then(setPermission).catch(() => setPermission("unavailable"))}
                        onChange={(key, value) => {
                            const next = { ...settings, [key]: value };
                            setSettings(next);
                            saveStorage("preferences", next);
                        }} />
                    <section className="panel preferences">
                        <div className="panel-heading"><h2>Location privacy</h2></div>
                        <div className="preference-row">
                            <span>Locations from GPS</span>
                            <button className="location-button" disabled={!locating && !place.current && !places.some((entry) => entry.current)}
                                onClick={clearLocation}>Clear GPS location</button>
                        </div>
                    </section>
                </> : <>
                    {page === "forecast" && <h1 className="screen-title">{place.name} forecast</h1>}
                    {weatherError && <p className="panel inline-status" role="status">{weatherError} <button onClick={() => setReload(reload + 1)}>Retry</button></p>}
                    {!data && !weatherError && <div className="panel inline-status" role="status">Loading weather for {place.name}…</div>}
                    {page === "home" && data && <>
                        <WeatherHero key={place.id} place={place} data={data} settings={settings} saved={saved}
                            onSave={toggleSaved} />
                        <HourlyForecast data={data} unit={settings.temperature} />
                        {alerts.length > 0 && <Advisories alerts={alerts} />}
                    </>}
                    {data && page === "home" && !wide && <Metrics data={data} settings={settings} />}
                    <div className={wide && page === "home" ? "dashboard-grid" : "forecast-stack"}>
                        {data && page === "home" && <DailyForecast data={data} unit={settings.temperature} limit={wide ? 7 : 5} />}
                        {(page === "forecast" || (wide && page === "home")) && <Radar place={place} timezone={data?.timezone} />}
                        {page === "forecast" && data && <OutdoorWindows data={data} unit={settings.temperature} />}
                        {page === "forecast" && data && <DailyForecast data={data} unit={settings.temperature} limit={10} />}
                    </div>
                    {data && page === "home" && wide && <Metrics data={data} settings={settings} />}
                </>}
                <footer><a href="https://open-meteo.com/">Open-Meteo</a><a href="https://www.rainviewer.com/">RainViewer</a>
                    {place.current && <a href="https://www.bigdatacloud.com/geocoding-apis/free-reverse-geocode-to-city-api">Location names by BigDataCloud</a>}
                    {place.current && place.name.startsWith("Near ") && <a href="https://www.geonames.org/">Nearby city data by GeoNames</a>}
                </footer>
            </main>
        </div>
        <div className="mobile-nav"><Navigation active={page} /></div>
    </>;
}
