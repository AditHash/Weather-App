import axios from "axios";

export async function getCoordinates(city, limit = 1) {
    const response = await axios.get(
        "https://api.openweathermap.org/geo/1.0/direct",
        {
            params: {
                q: city,
                limit,
                appid: process.env.OPENWEATHER_API_KEY
            },
            timeout: 5000
        }
    );

    return response.data;
}

export async function getCitySuggestions(query) {
    const locations = await getCoordinates(query, 5);

    return locations.map((location) => ({
        name: location.name,
        state: location.state ?? "",
        country: location.country,
        latitude: location.lat,
        longitude: location.lon
    }));
}

export async function getWeatherByCity(city) {
    const locations = await getCoordinates(city);

    if (locations.length === 0) {
        return null;
    }

    const location = locations[0];
    const response = await axios.get(
        "https://api.openweathermap.org/data/2.5/weather",
        {
            params: {
                lat: location.lat,
                lon: location.lon,
                appid: process.env.OPENWEATHER_API_KEY,
                units: "metric"
            },
            timeout: 5000
        }
    );

    const data = response.data;
    const currentCondition = data.weather[0];

    return {
        city: location.name,
        country: location.country,
        latitude: location.lat,
        longitude: location.lon,
        temperature: data.main.temp,
        feelsLike: data.main.feels_like,
        tempMin: data.main.temp_min,
        tempMax: data.main.temp_max,
        humidity: data.main.humidity,
        pressure: data.main.pressure,
        condition: currentCondition.main,
        description: currentCondition.description,
        icon: currentCondition.icon,
        windSpeed: data.wind.speed,
        windDirection: data.wind.deg,
        visibility: data.visibility,
        cloudCoverage: data.clouds.all,
        sunrise: data.sys.sunrise,
        sunset: data.sys.sunset,
        timezone: data.timezone
    };
}

export async function getForecastByCity(city) {
    const locations = await getCoordinates(city);

    if (locations.length === 0) {
        return null;
    }

    const location = locations[0];
    const response = await axios.get(
        "https://api.openweathermap.org/data/2.5/forecast",
        {
            params: {
                lat: location.lat,
                lon: location.lon,
                appid: process.env.OPENWEATHER_API_KEY,
                units: "metric"
            },
            timeout: 5000
        }
    );

    return response.data.list;
}
