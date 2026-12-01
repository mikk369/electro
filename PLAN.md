# Electro: plan

**PWA** (installable web app) for iPhone that shows the Nord Pool exchange electricity price for
Estonia and its neighbours, with calculators, calendar reminders, production data and history.
Install it on the iPhone with Safari → Share → "Add to Home Screen". No App Store and no Apple
Developer account needed.

**Stack:** Expo (React Native + TypeScript, Expo Router) exported as a **web-only** app
(`web.output: "server"`), hosted on **EAS Hosting** (`eas deploy`). React Native components run in
the browser through react-native-web.

> **Change on 2026-12-01:** the native iOS build (EAS Build, Swift widgets, native notifications,
> background tasks) was dropped in favour of a PWA, so no Apple Developer account is needed.
> See phase 9.

---

## 1. Data sources (Elering, free, no API key)

Elering sends no CORS headers, so a browser can't call it directly. The app calls same-origin
**API routes** that forward to Elering: `/api/elering/nps/price` and `/api/elering/system/with-plan`
(`src/app/api/elering/`).

| Data | Endpoint | Notes |
|---|---|---|
| Prices EE / LV / LT / FI | `https://dashboard.elering.ee/api/nps/price?start=ISO&end=ISO` | €/MWh, unix `timestamp` in seconds, **15-min resolution** (hourly in older data) |
| Production / consumption | `https://dashboard.elering.ee/api/system/with-plan?start=ISO&end=ISO` | `real` + `plan`: `production`, `production_renewable`, `solar_energy_production`, `consumption` (MW) |
| History | same price endpoint, back to 2013 | fetch history per month or year and cache it |

- Tomorrow's prices are published around 14:00 Estonian time. Before that, "Homme" is empty.
- Times come in UTC and are shown in `Europe/Tallinn`. DST days have 23 or 25 hours.
- Unit conversion: `s/kWh = €/MWh / 10`. With VAT (KM) multiply by **1.24** (Estonian VAT is 24%).
- Production data for LV, LT and FI is not in the Elering system endpoint. Use **ENTSO-E**
  (free API key) for that later, or start with Estonia only.

## 2. Screens (based on the mockups)

### 2.1 Main screen (Avaekraan)
- Header: logo, "HETKE BÖRSIHIND", 🇪🇪 flag, LIVE badge, ⋮ menu (settings)
- Big current price, colour-coded (green = cheap, yellow, orange, red = expensive)
- Stats row: MIN / MID / MAX / SOODNE PERIOOD (cheapest window)
- **Three chart views** (toggle icons):
  1. **List**: time, price, bar. Past hours are dimmed, the current hour is highlighted and auto-scrolled into view.
  2. **Bar chart**: horizontally scrollable, current bar highlighted, price labels on the bars
  3. **Line chart**: gradient fill, dots with labels
- Bottom bar: live clock + date
- Toggle buttons: **Homme** (tomorrow), **15min** (15-min vs hourly), **KM** (VAT on/off), **MWh** (€/MWh vs s/kWh)
- Navigation buttons: **Ajalugu**, **Kalkulaator**, **Tootmine**, **Võrdlus**

### 2.2 Võrdlus (country comparison)
- Table: time × EE / LV / LT / FI, each cell colour-coded by price level

### 2.3 Kalkulaator (2 tabs)
- **Planeeri** (device planner):
  - Inputs: power (W, max 20 kW) and duration (h, max 12 h) → kWh
  - "Mitte enne kella" (not before): a time picker
  - Mini heat-strip of today's and tomorrow's prices
  - Finds the cheapest continuous window (sliding window over the 15-min prices), then shows
    the cost, the saving vs the peak window, and the cost if started now
  - **Lisa kalendrisse**: adds a calendar event with an alarm X minutes before the start
- **Arve** (bill comparison, börs vs fixed):
  - Inputs: monthly kWh, fixed price (s/kWh), seller margin for exchange (s/kWh), monthly fee
  - Optional consumption profile (flat / evening-heavy / night-heavy)
  - Uses last month's real prices to show which package would have been cheaper and by how much

### 2.4 Tootmine (production, modal)
- Country tabs (EE first; others after ENTSO-E is added)
- Current renewable %, total MW
- Solar (forecast), renewable, non-renewable bars; bar or donut toggle
- Table of today's values by hour
- **Ajalugu** button: production history chart (day / month / year)

### 2.5 Ajalugu (price history)
- Range picker: day / week / month / year / all (2013→)
- Averages per period, country overlay (EE vs LV / LT / FI)
- Cache downloaded history on the device so old data is not fetched again

### 2.6 Settings (⋮)
- Default view, VAT default, colour thresholds (cheap / expensive), calendar alarm lead time, cheap/expensive periods to the calendar

## 3. Reminders (calendar instead of push notifications)
Safari web apps can't schedule notifications for later, and real Web Push would need a server
with a scheduler. Instead the app creates **calendar events with an alarm** (`.ics` from the
`/api/ics` route). The iPhone Calendar then reminds you even when Electro is closed.
- Planner (Kalkulaator → Planeeri): **Lisa kalendrisse** adds the cheapest window with an alarm
  X minutes before it starts.
- Settings: upcoming **cheap/expensive periods**, using your thresholds, can be added to the
  calendar in one go.
- Later option: real Web Push (iOS 16.4+ for home-screen apps) with VAPID keys plus a scheduled
  server job.

## 4. Offline & speed (service worker)
- `public/sw.js`: hashed bundles, fonts and icons are cached first. Pages are fetched from the
  network first with a 2.5 s timeout, then fall back to the cache. Elering data comes from the
  network first, or from the cache when offline.
- The last loaded prices are also kept in localStorage (AsyncStorage) and shown at startup.
- Home-screen **widgets are not possible** for a PWA on iOS.

## 5. Project structure
```
public/              manifest.json, sw.js, icon-192/512.png, apple-touch-icon.png
src/app/             screens: index, compare, calculator, production, history, settings
src/app/+html.tsx    HTML head (PWA meta tags, safe area, no bounce, SW registration)
src/app/api/         Elering proxy + .ics calendar route (run on EAS Hosting)
src/api/             price / history / production clients
src/lib/             time (Tallinn tz), price math, calendar, dialog
src/state/           settings (persisted) + shared prices (offline cache)
src/components/      lists, charts (svg), buttons, ui
```

## 6. Phases
1. ✅ **Setup**: Expo project, git
2. ✅ **Main screen**: current price, stats, list view, toggles (KM, MWh, 15min, Homme)
3. ✅ **Charts**: bar and line views, country comparison table
4. ✅ **Calculators**: planner (cheapest window), bill comparison
5. ✅ **Reminders**: calendar events (.ics) for the planner and for cheap/expensive periods
6. ✅ **Production + History**: Tootmine, price history back to 2013, cache
7. ❌ **Widgets**: dropped (not possible in a PWA)
8. ✅ **Icon**: Electro ⚡ icon, PWA icons
9. ✅ **PWA**: web-only, Elering proxy, manifest, service worker, offline data, iPhone safe
   area / no bounce / no input zoom
10. ⬜ **Publish**: `eas deploy --prod`, then add to the iPhone home screen

## 7. Things to decide
- ✅ Name: **Electro**. Palette: teal #00C2A8, amber #FFC233, violet #7C8CFF on night blue #0E1726. Icon done.
- Whether to show network fees (Elektrilevi võrgutasu) in the price, which would make the price
  shown the user's real total cost
- Whether LV/LT/FI production data is worth an ENTSO-E integration (needs a free API key)
- Whether to add real Web Push (needs a small server and scheduler)
