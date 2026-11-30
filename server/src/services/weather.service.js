import axios from "axios";

export async function getCoordinates(city) {
    const response = await axios.get(
        "https://api.openweathermap.org/geo/1.0/direct",
        {
            params: {
                q: city,
                limit: 1,
                appid: process.env.OPENWEATHER_API_KEY
            },
            timeout: 5000
        }
    );

    return response.data;
}
