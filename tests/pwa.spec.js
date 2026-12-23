import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (new URL(url, location.href).origin === "https://api.weather.gov") {
        return Promise.reject(new TypeError("Weather is disabled in the offline app-shell test."));
      }
      return originalFetch(input, init);
    };
  });
});

test("manifest has installable app metadata and mobile icons", async ({ page }) => {
  await page.goto("./");
  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifestUrl).toBeTruthy();
  const response = await page.request.get(manifestUrl);
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.name).toBe("Camelot Management Hub");
  expect(manifest.display).toBe("standalone");
  expect(new URL(manifest.start_url, response.url()).pathname).toBe(new URL("./", page.url()).pathname);
  for (const size of ["192x192", "512x512"]) {
    const icon = manifest.icons.find(item => item.sizes === size && item.purpose === "any");
    expect(icon).toBeTruthy();
    const iconResponse = await page.request.get(icon.src);
    expect(iconResponse.ok()).toBeTruthy();
    expect(iconResponse.headers()["content-type"]).toContain("image/png");
  }
  expect(manifest.icons.some(item => item.sizes === "512x512" && item.purpose === "maskable")).toBeTruthy();
});

test("app shell and local changes remain available offline without caching API responses", async ({ page, context }) => {
  await page.goto("./");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(new URL("./", page.url()).href);
  await page.getByRole("button", { name: /New task/ }).click();
  await page.getByLabel("Task", { exact: true }).fill("Offline sample task");
  await page.getByLabel("Assigned to").fill("Jamie Rivera");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.evaluate(() => fetch("./api/example-record"));
  const apiCached = await page.evaluate(async () => Boolean(await caches.match(new URL("./api/example-record", location.href).href)));
  expect(apiCached).toBeFalsy();

  await context.setOffline(true);
  await expect(page.locator("#network-status")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "A little more organized." })).toBeVisible();
  await page.getByRole("link", { name: /Task list/ }).click();
  await expect(page.getByText("Offline sample task")).toBeVisible();
  await context.setOffline(false);
  await expect(page.locator("#network-status")).toBeHidden();
});
