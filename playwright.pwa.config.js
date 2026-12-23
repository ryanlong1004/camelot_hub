import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "pwa.spec.js",
  use: { baseURL: `http://127.0.0.1:4180${process.env.VITE_BASE_PATH || "/"}` },
  projects: [
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 7"],
        launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
          ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
          : {}
      }
    },
    { name: "mobile-webkit", use: { ...devices["iPhone 13"] } }
  ],
  webServer: {
    command: "npm run build && npm run preview -- --port 4180 --strictPort",
    url: "http://127.0.0.1:4180",
    reuseExistingServer: false,
    timeout: 120000
  }
});
