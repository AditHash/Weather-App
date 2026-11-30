# Skylark Weather

React and Express dashboard for current conditions, hourly weather, ten-day forecasts, saved cities, and radar.

**Live app** · [skylark.adithash.in](https://skylark.adithash.in/)

![Skylark dashboard showing San Francisco weather, forecast, and radar](assets/skylark-dashboard.png)

## Location

Select **Use my location** in the header. Skylark rounds GPS coordinates before sharing them with providers or saving them in your browser. Use **Preferences → Clear GPS location** to remove stored GPS locations.

When a precise place name is unavailable, Skylark shows a nearby city using a reduced [GeoNames cities dataset](https://www.geonames.org/export/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

## Run locally

Use Node.js 22.12+ and run these commands in separate terminals.

```sh
npm --prefix server ci
npm --prefix server run dev
```

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` to port 3000. Browser location and notifications require a loopback address or HTTPS.

## Production

Vercel deploys two projects from this repo. The Vite project uses the `frontend` root and serves `skylark.adithash.in`. The Express project uses the `server` root. [The frontend Vercel config](frontend/vercel.json) routes `/api/*` to the backend.

To run the production build locally:

```sh
npm --prefix frontend run build
NODE_ENV=production npm --prefix server start
```

Express serves the built frontend and API on port 3000. Skylark uses Open-Meteo and RainViewer without an API key for personal use. The legacy OpenWeather routes still require `OPENWEATHER_API_KEY` in `server/.env`.
