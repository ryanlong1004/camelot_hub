import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

test.beforeEach(async ({ page }) => {
  await page.route("https://api.weather.gov/**", route => route.abort());
  await page.clock.setFixedTime(new Date(2026, 0, 30, 12));
  await page.goto("/");
});

test("calendar preserves month-end recurring events and role preview", async ({ page }, testInfo) => {
  async function expectEventOn(date) {
    const day = page.locator(`#calendar [data-date="${date}"]`).first();
    await expect(day).toBeVisible();
    if (testInfo.project.name === "desktop") {
      await expect(day.getByText(/Month-end planning/)).toBeVisible();
    } else {
      await expect(day.locator("xpath=following-sibling::tr[1]").getByText(/Month-end planning/)).toBeVisible();
      await expect(day.locator("xpath=following-sibling::tr[1]")).toContainText("Discuss the menu");
    }
  }

  await page.getByRole("link", { name: /Calendar/ }).click();
  await page.getByRole("button", { name: /New event/ }).click();
  await page.getByLabel("Event", { exact: true }).fill("Month-end planning");
  await page.getByLabel("Date", { exact: true }).fill("2026-01-31");
  await page.getByLabel("Repeats").selectOption("Monthly");
  await page.getByLabel("Visibility").selectOption("private");
  await page.getByLabel("Notes").fill("Discuss the menu");
  await page.getByRole("button", { name: "Add event" }).click();

  await expect(page.locator("#calendar").getByText(/Month-end planning/)).toBeVisible();
  await page.getByRole("button", { name: "Next month" }).click();
  await expectEventOn("2026-02-28");
  await page.getByRole("button", { name: "Next month" }).click();
  await expectEventOn("2026-03-31");
  await page.reload();
  await expect(page.locator("#calendar").getByText(/Month-end planning/)).toBeVisible();
  await page.getByLabel("Preview role").selectOption("management");
  await expect(page.getByText(/Month-end planning/)).toHaveCount(0);
});

test("a recurring task persists and creates its next occurrence when verified", async ({ page }) => {
  await page.getByRole("link", { name: /Task list/ }).click();
  await page.getByRole("button", { name: /New task/ }).click();
  await page.getByLabel("Task", { exact: true }).fill("Weekly review");
  await page.getByLabel("Assigned to").fill("Jamie Rivera");
  await page.getByLabel("Repeat after verification").selectOption("Weekly");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Mark Weekly review complete" }).click();
  await page.locator(".task-row").filter({ hasText: "Weekly review" }).getByRole("button", { name: "Verify" }).click();
  await expect(page.getByRole("button", { name: "Mark Weekly review complete" })).toBeVisible();
  await page.getByLabel("Filter by status").selectOption("Verified");
  await expect(page.locator(".task-row").filter({ hasText: "Weekly review" })).toContainText("verified Jan 30, 2026");
});

test("key screens and forms fit the viewport", async ({ page }) => {
  async function noHorizontalOverflow() {
    const sizes = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth
    }));
    expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.width);
  }

  await noHorizontalOverflow();
  await page.getByRole("button", { name: /New task/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await noHorizontalOverflow();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("link", { name: /Calendar/ }).click();
  await noHorizontalOverflow();
  await page.getByRole("link", { name: /People & records/ }).click();
  await noHorizontalOverflow();
});

test("direct file access explains how to start the app", async ({ page }) => {
  await page.goto(pathToFileURL(resolve("index.html")).href);
  await expect(page.getByRole("heading", { name: "Start the local app" })).toBeVisible();
  await expect(page.getByText("npm run dev")).toBeVisible();
});
