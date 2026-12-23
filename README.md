# Camelot Management Hub

A browser-only prototype for exploring the management calendar, master task list, and employee-record screens.

## Run locally

Install Node.js 20.19+ or 22.12+, then run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite in a modern browser. Changes are saved in that browser's local storage; they are not shared across devices, browsers, or different URLs. Clearing browser data deletes them. Sample dates are generated on the first visit. Data previously saved when opening `index.html` directly will not automatically appear on the local server.

To run the mobile and desktop browser tests, install Playwright's browser once with `npx playwright install chromium`, then run `npm test`. Run `npm run build` to check the production build.

The calendar uses FullCalendar, and date calculations use date-fns. Monthly and yearly recurring dates retain the prototype's behavior: dates beyond the end of a month fall on its last day, then return to the original day when possible.

## Mobile installation and offline use

The production build is a progressive web app (PWA). After visiting it online and allowing the app shell to finish caching, compatible mobile browsers can install it and reopen it offline. On iPhone, use Safari's Share menu and choose **Add to Home Screen**; on Android, use the browser's install or add-to-home-screen option. Availability and behavior vary by device and browser.

Run `npm run build` followed by `npm run preview` to try the production build locally. The development server does not enable offline support. For use on a phone, the app must be hosted at an address the phone can reach over HTTPS; `localhost` on a computer is not accessible as `localhost` on a phone.

Only static app assets are precached. Prototype records remain in each browser's local storage, are not synchronized or backed up, and can be lost when browser data is cleared or evicted. Offline access does not make the prototype secure or enable email reminders. A new version activates after existing app tabs are closed and the app is reopened.

To test the production PWA, install browsers with `npx playwright install chromium webkit` and run `npm run test:pwa`. Playwright's WebKit is not a substitute for testing on real iPhone and Android devices.

## Important limitations

- **Use sample data only.** The role selector is a visual preview, not authentication or access control. Anyone with access to the browser or its local storage can read all prototype data, including owner-only and private entries.
- Calendar reminders appear in the overview when an event enters its reminder window. They are calculated while the app is open; there are no background notifications or email delivery.
- Recurring calendar events appear automatically. A recurring task creates its next occurrence when a manager verifies the current one. Completed and verified tasks remain visible through the task status filter.
- The staff preview represents Jamie Rivera in Servers and shows tasks assigned to Jamie, Servers, or All staff. It is not a real user account.
- Employee records and bonus guidelines are editable examples; they are not connected to payroll or other live systems. Restaurant performance tracking is a placeholder.

A real shared deployment needs server-side authentication and authorization, protected storage and backups, individual accounts, and a background reminder service with an email provider before any real employee information is entered.

## Weather (issue #1)

The Overview shows current observations and a seven-day forecast from the [National Weather Service API](https://www.weather.gov/documentation/services-web-api). NWS data is free to use for any lawful purpose without an API key, including commercial use. Attribution links to NWS; no endorsement is implied. Rate limits are unpublished, and timely delivery is not guaranteed.

ZIP 18411 is fixed to Clarks Summit, PA at 41.4878, -75.7057, verified using [Zippopotam.us](https://api.zippopotam.us/us/18411). This is the ZIP location, not the restaurant's exact coordinates. The API discovers the local forecast grid and nearest observation station; no device geolocation or employee information is sent. Browsers send their normal User-Agent; no private API key is needed.

Temperatures are shown in Fahrenheit; timestamps use Eastern time. Daily forecasts combine the NWS daytime high and nighttime low for each local date, starting with the first available period, up to seven dates. If today's daytime period has ended, its high is unavailable rather than invented. Missing fields and partial service failures are displayed explicitly.

Weather refreshes when Overview is active and visible, at most every 15 minutes, and can be refreshed manually after a one-minute cooldown. HTTP caching follows the provider's response headers. Observation timestamps older than 90 minutes and forecast issue times older than 12 hours are labelled stale. Refresh failures and offline states label previously fetched data as potentially stale.

Weather is retained only in memory while the app is open, not in local storage or the PWA cache. An offline reopening cannot retrieve weather and explains that a connection is needed. There are no weather alerts or guarantees suitable for safety-critical decisions. Weather tests use mocked responses, not the live service.

The compact card uses Lucide icons and a horizontally scrollable seven-day strip. Hover or focus a day to preview its detailed forecast, wind, and precipitation; tap or click to keep those details open, and select it again to collapse them. The current-conditions tile reveals station information. Escape dismisses the details. Missing high/low temperatures use a dash in the strip and are explicitly labelled unavailable in accessible text and details.

## GitHub Actions and Pages

The workflow in `.github/workflows/ci.yml` runs mobile and desktop workflows plus production PWA tests in Chromium and WebKit. Pull requests only run tests. Successful builds on `main` (including manual workflow runs) deploy the tested build to GitHub Pages.

In the repository's **Settings > Pages**, choose **GitHub Actions** as the build source. Once the workflow files are pushed and deployment succeeds, the expected demo address is `https://ryanlong1004.github.io/camelot_hub/`.

This is a **public sample-data demo**, not a secure restaurant deployment. Do not enter real employee information. No backend, authentication, shared records, or email delivery is provided.

To test the Pages path locally:

```sh
VITE_BASE_PATH=/camelot_hub/ npm run test:pwa
VITE_BASE_PATH=/camelot_hub/ npm run preview
```

The PWA test command builds the app before testing it. Open the preview address with `/camelot_hub/` appended. Other hosts serving at the root can use the default build without `VITE_BASE_PATH`.
