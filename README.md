# ⚡ Electro

Estonian electricity exchange prices (Nord Pool via Elering) as a **PWA for iPhone**: live price,
charts, country comparison, calculators, calendar reminders, production data and history back to
2013. No App Store and no Apple Developer account needed.

Built with Expo (React Native + TypeScript, Expo Router), exported for the web only. See
[PLAN.md](PLAN.md) for the full plan.

## What's in the app

- **Main screen:**
  - List, bar and line chart views. The current hour is highlighted and auto-scrolled into view.
  - The ⋮ menu opens Settings. Tap the **LIVE** badge to refresh.
  - Your choices are remembered: view, KM (VAT), MWh, 15min.
- **Võrdlus:** EE / LV / LT / FI table for today or tomorrow, with daily averages.
- **Kalkulaator:**
  - **Planeeri:** enter power, duration and "mitte enne kella". It finds the cheapest time, which can run past
    midnight, and shows the cost, the saving versus the most expensive time, and the cost if you start right away.
    **Lisa kalendrisse** adds it to the iPhone Calendar with an alarm before the start.
  - **Arve:** compares the exchange package against a fixed package using the last 30 days of real prices and your
    usage profile (ühtlane / päev / õhtu / öö).
- **Reminders:** in Settings, upcoming cheap ("soodne") and expensive ("kallis") periods, using your thresholds,
  can be added to the calendar in one tap. The Calendar reminds you even when Electro is closed.
- **Tootmine:** Estonia's renewable %, total MW, consumption and import/export. It has a bar or donut view, an hourly
  table for today, and 7/30/90-day history.
- **Ajalugu:** daily, monthly or yearly price averages back to 2013, with countries you can switch on and off. The
  first full load takes about 2 seconds, and past years are then saved on the phone.
- **Offline:** the app opens fast and shows the last loaded prices without internet (service worker + local cache).
- **App icon:** a yellow ⚡ inside a teal ring on night blue.

## Add Electro to the iPhone home screen

1. Open **https://iamelectro.webcodes.ee** in **Safari**. It has to be Safari, not Chrome or a browser inside
   Facebook or Instagram. Only Safari can add web apps to the home screen.
2. Wait until the prices load.
3. Tap the **Share** button, the square with an arrow pointing up. In newer iOS versions it may be behind the
   **⋯** menu.
4. Scroll down and tap **Add to Home Screen** ("Lisa avakuvale").
5. The name is already **Electro**. If you see **Open as Web App**, leave it on. Tap **Add**.
6. A yellow ⚡ icon appears on the home screen. Always open Electro from there. It opens full screen and works
   offline.

**If the icon is a screenshot instead of the ⚡ logo,** remove it, open
`https://iamelectro.webcodes.ee/apple-touch-icon.png` in Safari to check that it loads, then add the app
again.

**After an update,** open Electro, swipe it away to close it completely, and open it again.

## Test in the browser

```powershell
npm install
npx expo start --web          # dev server with hot reload: http://localhost:8081
```

To test the real production build, including the service worker and offline mode:

```powershell
npx expo export -p web
npx expo serve                # http://localhost:8081
```

In Chrome or Edge, open DevTools → toggle the device toolbar (iPhone size) → Application tab to see the
manifest and service worker. Tick **Offline** on the Network tab to test offline mode.

To try it on your iPhone before publishing, open `http://<PC-IP>:8081` in Safari while on the same Wi-Fi.
"Add to Home Screen" and offline mode need HTTPS, though, so test those after publishing.

## Publish (EAS Hosting)

One time only:

```powershell
npx eas-cli@latest login      # same account as expo.dev
npx eas-cli@latest init       # links the project (adds a projectId to app.json)
```

Every release:

```powershell
npx expo export -p web
npx eas-cli@latest deploy --prod
```

The command prints your URL (for example `https://electro.expo.app`). On the iPhone, open it in **Safari** → Share →
**Add to Home Screen**.

## Self-host with Node + pm2 (e.g. zone.ee)

On the server, in the subdomain folder (it must be empty for the `.`):

```bash
git clone <repo-url> .
npm ci
npx expo export -p web
pm2 start ecosystem.config.js     # set PORT in ecosystem.config.js first
pm2 save
```

Update after changes:

```bash
git pull && npm ci && npx expo export -p web && pm2 restart electro
```

`server.js` serves `dist/client` (static files) and `dist/server` (pages + `/api` routes). Point the
domain at the Node port in the host's control panel and turn on HTTPS (needed for the PWA).

## Update after changes

1. Change the code and check it with `npx expo start --web`.
2. `npx expo export -p web` then `npx eas-cli@latest deploy --prod`.
3. On the iPhone, open Electro. The new version loads in the background. Close and reopen the app once to see it.
4. If you change `public/sw.js`, bump `VERSION` inside it so old caches are cleared.

## Project layout

```
public/              manifest.json, sw.js (service worker), PWA icons
src/app/             screens: index (main), compare, calculator, production, history, settings
src/app/+html.tsx    HTML head: PWA meta tags, safe area, no bounce, service worker registration
src/app/api/         Elering proxy (Elering blocks direct browser calls) + .ics calendar route
src/api/             Elering prices, history aggregation (cached), production data
src/lib/             time (Tallinn tz), price math, calendar, dialog
src/state/           settings (persisted) + shared prices (offline cache)
src/components/      list, charts (svg), buttons, ui
```

Data: [Elering dashboard API](https://dashboard.elering.ee/api). No key needed.
