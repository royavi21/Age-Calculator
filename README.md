# Age Calculator (installable PWA)

## Click here for direct link: https://age-calculator-avi.netlify.app

Exact age, birthday countdowns, age comparison, planetary age, date add/subtract and work-experience totals. Runs fully offline. No account and no server: data stays on the device.

## Setup

Needs Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev        # development server (no service worker in dev)
npm run build      # type-check and build into dist/
npm run preview    # serve the built app, with service worker
```

## Tests

```bash
npm test                        # 38 unit tests: dates, leap years, planets, work overlap, backup
npx playwright install chromium # once
npm run build && npm run test:e2e   # 89 browser checks; screenshots in test-results/
```

`npm run icons` regenerates the app icons and iOS splash screens from the SVG mark in `scripts/generate-icons.mjs`.

## Deploy

`dist/` is a static site. It uses relative paths and hash routes, so it works at a domain root or in a sub-folder with no server rules. **It must be served over HTTPS** (localhost is the only exception), otherwise it cannot be installed or work offline. Opening `index.html` from disk will not work.

- **Netlify Drop:** drag the `dist` folder onto [https://app.netlify.com/drop](https://app.netlify.com/drop), then claim the site with a free account.
- **GitHub Pages, Vercel, Cloudflare Pages:** publish `dist/` (build command `npm run build`).

After deploying a new version, open apps show "A new version is ready" with an **Update app** button.

## Install on a phone

- **Android (Chrome):** tap **Install** on the Home screen banner, or ⋮ → *Install app* / *Add to Home screen*.
- **iPhone / iPad (Safari):** Share → *Add to Home Screen*.

## Structure

```
src/
  lib/         pure logic: date, age, planets, zodiac, work, format, backup, share
  db/          IndexedDB wrapper with in-memory fallback
  state/       app store, PWA install/update state
  components/  shared UI (date field, dialogs, forms, avatar)
  pages/       Home, People (My Data), Compare, Planets, Tools, DateMath, Work, Settings
scripts/       icon and splash generator
tests/         unit tests and end-to-end script
```

## Calculation rules

- **Age** is calendar based: whole years and months, then remaining days. A day that does not exist is clamped to the month's end, so 31 Jan to 29 Feb 2024 is 1 month. The unit tests were also cross-checked against Python's `relativedelta` on 200,000 random date pairs with no differences (default 28 February rule).
- **29 February birthdays** fall on 28 February in other years by default. Settings can change this to 1 March.
- **Hours, minutes, seconds** are real elapsed time from local midnight, or from the birth time if entered. The birth time is read in the device's current time zone.
- **Add/Subtract** applies years and months first, then weeks and days. "Difference" is counted forward from the earlier date, so after month-end clamping it can read differently from the amount entered.
- **Work experience** counts both the joining and leaving dates. Overlapping and back-to-back periods are merged. Across separate periods, every 30 spare days become one month.
- **Weekends** are selectable. The default is Friday and Saturday when the device time zone is Asia/Dhaka, otherwise Saturday and Sunday.
- **Planetary age** is days lived divided by the sidereal orbital period. The Earth card follows the calendar birthday.
- **Zodiac** uses fixed Western sun-sign dates, so people born on a boundary day may differ by a day.
- Supported years: 1800 to 2400.

## Platform limits

- **iOS has no install prompt.** The app shows Safari instructions instead.
- **iOS keeps Home Screen app data separate from Safari.** Install first, or move data with Backup and Restore.
- **Browsers can delete site data** (clearing history, low storage, or Safari after long disuse for sites that are not installed). Keep a backup. The app asks for persistent storage where supported.
- **No birthday notifications.** Reliable scheduled notifications need a push server, which would break the no-server design.
- **Splash screens** on iOS cover common portrait sizes; other sizes show a blank launch screen. Android builds its splash from the manifest.
- **Native share** appears only where the browser supports it; otherwise use the copy buttons.
- **Backups are plain JSON** and are not encrypted. They include photos, names and birth dates.

## Not yet verified

The browser tests run in Chromium with phone-sized screens and an emulated iPhone. Installation and behaviour on a physical Android phone or iPhone, and in real Safari, still need a manual check:

1. Install from Chrome (Android) and Safari (iOS) and open from the home screen.
2. Turn on airplane mode, reopen, and add a birthday.
3. Download a backup and restore it.
4. Open the date picker and the share sheet.