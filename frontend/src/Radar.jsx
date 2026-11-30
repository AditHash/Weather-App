import React, { useEffect, useRef, useState } from "react";
import { Layers, Pause, Play, Radar as RadarIcon } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { localTime, request } from "./weather.js";

export default function Radar({ place, timezone = "UTC" }) {
    const container = useRef(null);
    const map = useRef(null);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [tileError, setTileError] = useState(false);
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [visible, setVisible] = useState(true);
    const [attempt, setAttempt] = useState(0);
    const frame = data?.frames[index];

    useEffect(() => {
        const controller = new AbortController();
        const refresh = () => {
            request("radar", null, controller.signal).then((result) => {
                setData(result);
                setIndex(result.frames.length - 1);
                setError("");
            }).catch((failure) => {
                if (!controller.signal.aborted) setError(failure.message);
            });
        };
        refresh();
        const timer = setInterval(refresh, 300_000);
        return () => {
            controller.abort();
            clearInterval(timer);
        };
    }, [attempt]);

    useEffect(() => {
        const instance = L.map(container.current, { minZoom: 2, maxZoom: 7, scrollWheelZoom: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(instance);
        map.current = instance;
        return () => {
            instance.remove();
            map.current = null;
        };
    }, []);

    useEffect(() => {
        map.current.setView([place.latitude, place.longitude], 6);
        const marker = L.circleMarker([place.latitude, place.longitude], {
            radius: 6, color: "white", fillColor: "#00355f", fillOpacity: 1, weight: 2
        }).addTo(map.current);
        return () => marker.remove();
    }, [place.latitude, place.longitude]);

    useEffect(() => {
        if (!frame || !visible) return undefined;
        setTileError(false);
        const layer = L.tileLayer(`${data.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`, {
            opacity: 0.72, maxZoom: 7, attribution: '<a href="https://www.rainviewer.com/">RainViewer</a>'
        });
        layer.on("tileerror", () => setTileError(true));
        layer.addTo(map.current);
        return () => layer.remove();
    }, [data, frame, visible]);

    useEffect(() => {
        if (!playing || !data || !visible) return undefined;
        const timer = setInterval(() => setIndex((value) => (value + 1) % data.frames.length), 6500);
        return () => clearInterval(timer);
    }, [playing, visible, data]);

    return <section className="panel radar-panel" aria-labelledby="radar-title">
        <div className="panel-heading"><h2 id="radar-title"><RadarIcon /> Live radar</h2>
            <button className="text-button" type="button" aria-pressed={visible} onClick={() => setVisible(!visible)}>
                <Layers size={16} /> Precipitation
            </button>
        </div>
        <div className="radar-map" ref={container} aria-label={`Radar map centered on ${place.name}`} />
        {error && <p className="inline-status" role="status">{error} <button onClick={() => setAttempt(attempt + 1)}>Retry</button></p>}
        {tileError && visible && <p className="inline-status" role="status">Some radar tiles couldn’t load.</p>}
        {frame && visible && <div className="radar-controls">
            <button className="icon-button" aria-label={playing ? "Pause radar" : "Play radar"} onClick={() => setPlaying(!playing)}>{playing ? <Pause /> : <Play />}</button>
            <input type="range" min="0" max={data.frames.length - 1} value={index}
                aria-label="Radar frame" aria-valuetext={localTime(frame.time, timezone)}
                onChange={(event) => { setPlaying(false); setIndex(Number(event.target.value)); }} />
            <time dateTime={new Date(frame.time * 1000).toISOString()}>{localTime(frame.time, timezone)}</time>
        </div>}
        {!frame && !error && <p className="inline-status" role="status">Loading radar…</p>}
    </section>;
}
