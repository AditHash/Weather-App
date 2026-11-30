import cities from "../data/cities.json" with { type: "json" };

const radians = Math.PI / 180;
const maxDistanceKm = 50;
const earthRadiusKm = 6371;
const countries = new Intl.DisplayNames(["en"], { type: "region" });

export function nearbyCity(latitude, longitude) {
    let closest = null;
    let shortest = Math.sin(maxDistanceKm / (2 * earthRadiusKm)) ** 2;
    const latitudeRange = maxDistanceKm / (earthRadiusKm * radians);
    const cosLatitude = Math.cos(latitude * radians);

    for (const [name, lat, lon, countryCode] of cities) {
        const deltaLat = lat - latitude;
        if (Math.abs(deltaLat) > latitudeRange) continue;
        const distance = Math.sin(deltaLat * radians / 2) ** 2 +
            cosLatitude * Math.cos(lat * radians) * Math.sin((lon - longitude) * radians / 2) ** 2;
        if (distance >= shortest) continue;
        shortest = distance;
        closest = { name, countryCode };
    }

    return closest && { name: closest.name, country: countries.of(closest.countryCode) };
}
