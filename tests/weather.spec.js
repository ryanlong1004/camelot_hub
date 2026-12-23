import { expect, test } from "@playwright/test";

const now = new Date("2026-01-30T17:00:00Z");
const points = {
  properties: {
    forecast: "https://api.weather.gov/gridpoints/BGM/77,30/forecast",
    observationStations: "https://api.weather.gov/gridpoints/BGM/77,30/stations"
  }
};
const forecast = {
  properties: {
    updateTime: now.toISOString(),
    periods: Array.from({ length: 14 }, (_, index) => {
      const date = new Date(Date.UTC(2026, 0, 30 + Math.floor(index / 2))).toISOString().slice(0, 10);
      return {
        startTime: `${date}T${index % 2 === 0 ? "06" : "18"}:00:00-05:00`,
        isDaytime: index % 2 === 0,
        temperature: index % 2 === 0 ? 44 : 28,
        temperatureUnit: "F",
        shortForecast: index % 2 === 0 ? "Mostly Sunny" : "Partly Cloudy",
        detailedForecast: index % 2 === 0 ? "Mostly sunny, with a high near 44." : "Partly cloudy, with a low around 28.",
        windSpeed: "6 mph",
        windDirection: "NW",
        probabilityOfPrecipitation: { value: 20 }
      };
    })
  }
};
const observation = {
  properties: {
    timestamp: now.toISOString(),
    temperature: { value: 10, unitCode: "wmoUnit:degC" },
    textDescription: "Clear",
    icon: "https://api.weather.gov/icons/land/day/skc"
  }
};
async function mockWeather(page, { current = observation, forecastStatus = 200, pointsStatus = 200 } = {}) {
  await page.route("https://api.weather.gov/**", async route => {
    const url = route.request().url();
    if (url.includes("/points/")) {
      expect(url).toBe("https://api.weather.gov/points/41.4878,-75.7057");
      await route.fulfill({ status: pointsStatus, json: points });
    } else if (url.endsWith("/stations")) {
      await route.fulfill({ json: { features: [{ id: "https://api.weather.gov/stations/KAVP", properties: { name: "Scranton Airport" } }] } });
    } else if (url.endsWith("/observations/latest")) {
      await route.fulfill({ json: current });
    } else if (url.endsWith("/forecast")) {
      await route.fulfill({ status: forecastStatus, json: forecast });
    } else throw new Error(`Unexpected weather request: ${url}`);
  });
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: now });
});

test("shows current weather and exactly seven local forecast dates without mobile overflow", async ({ page }) => {
  await mockWeather(page);
  await page.goto("/");
  const panel = page.getByRole("region", { name: "Weather at Camelot" });
  await expect(panel).toContainText("Clarks Summit, PA · ZIP 18411");
  await expect(panel).toContainText("50°F");
  await expect(panel).toContainText("Observed Jan 30");
  await expect(panel.locator(".weather-forecast li")).toHaveCount(7);
  await expect(panel.locator(".weather-forecast button").last()).toHaveAttribute("aria-label", /Thursday, Feb 5/);
  await expect(panel.locator(".weather-forecast button").first()).toHaveAttribute("aria-label", /high 44°F, low 28°F/);
  await expect(panel.locator(".weather-forecast svg")).toHaveCount(7);
  await expect(panel.locator("#weather-details")).toBeHidden();
  const box = await panel.boundingBox();
  expect(box.height).toBeLessThan(380);
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(width[0]).toBeLessThanOrEqual(width[1]);
  await page.getByLabel("Preview role").selectOption("staff");
  await expect(panel).toContainText("50°F");
});

test("shows loading while the request is in flight", async ({ page }) => {
  await page.route("https://api.weather.gov/**", route => route.abort());
  let request;
  await page.route("https://api.weather.gov/points/**", route => { request = route; });
  await page.goto("/");
  await expect(page.getByText("Loading weather…")).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh weather" })).toBeDisabled();
  await request.fulfill({ status: 503, json: {} });
  await expect(page.getByText("Weather unavailable. Please try again.")).toBeVisible();
});

test("reports service failure and allows a retry after the cooldown", async ({ page }) => {
  await mockWeather(page, { pointsStatus: 503 });
  await page.goto("/");
  await expect(page.getByText("Weather unavailable. Please try again.")).toBeVisible();
  await page.clock.fastForward(60000);
  await mockWeather(page);
  await page.getByRole("button", { name: "Refresh weather" }).click();
  await expect(page.locator(".weather-current")).toContainText("50°F");
});

test("reports unavailable observations without hiding a valid forecast", async ({ page }) => {
  await mockWeather(page, { current: { properties: {} } });
  await page.goto("/");
  await expect(page.getByText("Current conditions unavailable.")).toBeVisible();
  await expect(page.locator(".weather-forecast li")).toHaveCount(7);
});

test("reports missing temperatures and stale observation timestamps honestly", async ({ page }) => {
  await mockWeather(page, {
    current: { properties: { ...observation.properties, timestamp: "2026-01-30T14:00:00Z", temperature: { value: null, unitCode: "wmoUnit:degC" } } }
  });
  await page.goto("/");
  await expect(page.locator(".weather-current")).toContainText("Unavailable");
  await expect(page.getByText("Stale observation.")).toBeVisible();
  await expect(page.getByText(/Observed Jan 30, 9:00 AM EST/)).toBeVisible();
});

test("offline weather is labelled stale and reconnecting restores refresh", async ({ page, context }) => {
  await mockWeather(page);
  await page.goto("/");
  await expect(page.locator(".weather-current")).toContainText("50°F");
  await context.setOffline(true);
  await expect(page.getByText("Offline. Showing previously fetched weather; it may be stale.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh weather" })).toBeDisabled();
  await context.setOffline(false);
  await expect(page.getByText("Offline. Showing previously fetched weather; it may be stale.")).toHaveCount(0);
  await page.clock.fastForward(60000);
  await expect(page.getByRole("button", { name: "Refresh weather" })).toBeEnabled();
});

test("selecting forecast tiles reveals detail and tapping again collapses it", async ({ page }) => {
  await mockWeather(page);
  await page.goto("/");
  const tile = page.locator(".weather-forecast button").first();
  const details = page.getByRole("region", { name: "Weather details" });
  await tile.click();
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(details).toContainText("Mostly sunny, with a high near 44.");
  await expect(details).toContainText("Wind 6 mph NW · Precipitation 20%");
  await tile.click();
  await expect(details).toBeHidden();
  await page.getByRole("button", { name: "Current weather details" }).click();
  await expect(details).toContainText("Station: Scranton Airport");
});

test("keyboard focus and mouse hover reveal forecast details", async ({ page }, testInfo) => {
  await mockWeather(page);
  await page.goto("/");
  const tile = page.locator(".weather-forecast button").first();
  const details = page.getByRole("region", { name: "Weather details" });
  await tile.focus();
  await expect(details).toContainText("Mostly sunny, with a high near 44.");
  await tile.press("Escape");
  await expect(details).toBeHidden();
  await page.getByRole("button", { name: "Refresh weather" }).evaluate(button => button.blur());
  if (testInfo.project.name === "desktop") {
    await tile.hover();
    await expect(details).toContainText("Mostly sunny, with a high near 44.");
    await page.getByRole("heading", { name: "Weather at Camelot" }).hover();
    await expect(details).toBeHidden();
  }
});
