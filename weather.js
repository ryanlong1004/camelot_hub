export const WEATHER_LOCATION = {
  name: "Clarks Summit, PA",
  zip: "18411",
  latitude: 41.4878,
  longitude: -75.7057,
  timeZone: "America/New_York"
};

async function requestJSON(endpoint) {
  const url = new URL(endpoint);
  if (url.origin !== "https://api.weather.gov") throw new Error("Invalid weather service endpoint.");
  const response = await fetch(url, {
    headers: { Accept: "application/geo+json" },
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`Weather service returned HTTP ${response.status}.`);
  return response.json();
}

function validTimestamp(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function fahrenheit(value, unit) {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value)) throw new Error("Invalid weather temperature.");
  if (unit === "F" || unit === "wmoUnit:degF") return Math.round(value);
  if (unit === "C" || unit === "wmoUnit:degC") return Math.round(value * 9 / 5 + 32);
  throw new Error("Unknown weather temperature unit.");
}

async function currentConditions(stationsEndpoint) {
  const stations = await requestJSON(stationsEndpoint);
  const station = stations.features?.[0];
  if (!station?.id || typeof station.properties?.name !== "string") throw new Error("No nearby observation station is available.");
  const observation = (await requestJSON(`${station.id}/observations/latest`)).properties;
  if (!validTimestamp(observation?.timestamp)) throw new Error("The observation has no valid update time.");
  return {
    temperature: fahrenheit(observation.temperature?.value, observation.temperature?.unitCode),
    conditions: typeof observation.textDescription === "string" && observation.textDescription.trim()
      ? observation.textDescription : "Conditions unavailable",
    observedAt: observation.timestamp,
    isDaytime: observation.icon?.includes("/night/") ? false : observation.icon?.includes("/day/") ? true : null,
    station: station.properties.name
  };
}

async function forecastConditions(forecastEndpoint) {
  const forecast = (await requestJSON(forecastEndpoint)).properties;
  if (!validTimestamp(forecast?.updateTime) || !Array.isArray(forecast.periods) || !forecast.periods.length) {
    throw new Error("No valid forecast is available.");
  }
  const days = new Map();
  for (const period of forecast.periods) {
    if (!validTimestamp(period.startTime) || typeof period.isDaytime !== "boolean" || typeof period.shortForecast !== "string" || !period.shortForecast.trim()) {
      throw new Error("The forecast contains an invalid period.");
    }
    const date = period.startTime.slice(0, 10);
    const day = days.get(date) || { date, high: null, low: null, conditions: period.shortForecast, isDaytime: period.isDaytime, periods: [] };
    const temperature = fahrenheit(period.temperature, period.temperatureUnit);
    if (period.isDaytime) {
      day.high = temperature;
      day.conditions = period.shortForecast;
      day.isDaytime = true;
    } else day.low = temperature;
    day.periods.push({
      label: period.isDaytime ? "Day" : "Night",
      details: typeof period.detailedForecast === "string" ? period.detailedForecast : period.shortForecast,
      wind: typeof period.windSpeed === "string" ? `${period.windSpeed}${typeof period.windDirection === "string" ? ` ${period.windDirection}` : ""}` : "Unavailable",
      precipitation: Number.isFinite(period.probabilityOfPrecipitation?.value) ? `${period.probabilityOfPrecipitation.value}%` : "Unavailable"
    });
    days.set(date, day);
  }
  return { issuedAt: forecast.updateTime, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7) };
}

export async function fetchWeather() {
  const { latitude, longitude } = WEATHER_LOCATION;
  const points = (await requestJSON(`https://api.weather.gov/points/${latitude},${longitude}`)).properties;
  if (!points?.forecast || !points.observationStations) throw new Error("Weather is unavailable for this location.");
  const [current, forecast] = await Promise.allSettled([
    currentConditions(points.observationStations),
    forecastConditions(points.forecast)
  ]);
  const result = {
    current: current.status === "fulfilled" ? current.value : null,
    forecast: forecast.status === "fulfilled" ? forecast.value : null,
    currentError: current.status === "rejected" ? current.reason.message : null,
    forecastError: forecast.status === "rejected" ? forecast.reason.message : null
  };
  if (!result.current && !result.forecast) throw new Error("Current conditions and forecast are unavailable.");
  return result;
}
