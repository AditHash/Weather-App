# Weatherline

A responsive weather dashboard built with React, Vite, Express, and OpenWeather. Search for a city, view current conditions and a five-day forecast, use autocomplete suggestions, and save favorite places in your browser.

## Requirements

- Node.js 20.19+ or 22.12+
- An OpenWeather API key with access to geocoding, current weather, and five-day forecast endpoints

The API key stays on the server. Do not add it to frontend environment variables.

## Run the backend

```bash
cd server
cp .env.example .env
```

Add your OpenWeather key to `server/.env`, then run:

```bash
npm install
npm run dev
```

The API listens on `http://localhost:3000` by default.

## Run the frontend

In a second terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the local URL printed by Vite (by default `http://localhost:5173`). Vite proxies `/api` requests to the backend, including when you open the WSL network URL.

## API routes

- `GET /api/cities?q=Lon` — up to five matching cities
- `GET /api/weather?city=London` — normalized current conditions
- `GET /api/forecast?city=London` — five-day forecast entries at three-hour intervals

The frontend groups forecast entries into daily cards using the selected city's timezone.

## Production build

```bash
cd frontend
npm run build
```

The generated static site is written to `frontend/dist/`.
