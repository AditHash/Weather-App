# Skylark Weather

React and Express dashboard for current conditions, hourly weather, ten-day forecasts, saved cities, and radar.

![Skylark dashboard showing San Francisco weather, forecast, and radar](assets/skylark-dashboard.png)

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

Open `http://localhost:5173`. Vite proxies `/api` to port 3000. Browser location and notifications require localhost or HTTPS.

## Production

```sh
npm --prefix frontend run build
NODE_ENV=production npm --prefix server start
```

Express serves the built frontend and API on port 3000. Skylark uses Open-Meteo and RainViewer without an API key for personal use. The legacy OpenWeather routes still require `OPENWEATHER_API_KEY` in `server/.env`.
