# Electro: plan

iOS app (Android for free) that shows the Nord Pool exchange electricity price for Estonia
and its neighbours, with calculators, notifications, production data and home-screen widgets.

**Stack:** Expo (React Native + TypeScript, expo-router), built in the cloud with EAS Build,
so no Mac is needed. Developed on Windows and tested on iPhone with Expo Go or a dev build.

---

## 1. Data sources (Elering, free, no API key)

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
  - **Telli teavitus**: schedules a local notification X minutes before the start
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
- Default view, VAT default, colour thresholds (cheap / expensive), notification preferences

## 3. Notifications
All of these are **local notifications** (`expo-notifications`), so no server is needed:
- Device reminder from the planner
- "Cheap price starts / expensive price starts": after prices are fetched, the app
  schedules notifications for the user's thresholds
- Background refresh (`expo-background-task`) fetches tomorrow's prices after 14:00 and
  reschedules the notifications. iOS decides when background tasks actually run, so the
  app also reschedules every time it is opened.
- Later, if this needs to be 100% reliable: a small server plus remote push. Not in v1.

## 4. Home-screen widgets (the hardest part)
iOS widgets **must be written in SwiftUI (WidgetKit)**; React Native code cannot run there.
- Use `@bacons/apple-targets` (Expo config plugin) to add a widget target to the project.
- The app writes prices to a shared **App Group** storage, and the widget reads them from there.
- Widget 1 (small): "Hetkel 19:00–20:00 · 20.08 s/kWh" with a refresh button
- Widget 2 (medium/large): bar chart for today/tomorrow with a current-hour highlight
- EAS Build compiles the Swift code in the cloud, but iterating on widget UI without a Mac
  is slow. Leave this phase until last.

## 5. Project structure
```
src/
  app/                 expo-router screens (index, calculator, production, history, compare, settings)
  api/elering.ts       fetch + types + unit conversion
  lib/prices.ts        min/max/avg, cheapest window, hourly aggregation, colour levels
  lib/notifications.ts scheduling
  lib/storage.ts       cache + settings (AsyncStorage)
  components/          PriceHeader, StatsRow, PriceList, PriceBars, PriceLine, Toggles, Clock
  theme.ts             dark navy theme + price colours
targets/widget/        SwiftUI widget (phase 6)
```
Libraries: `@tanstack/react-query` (fetching/caching), `react-native-svg` + `victory-native`
or custom SVG charts, `@react-native-async-storage/async-storage`, `expo-notifications`,
`expo-background-task`, `date-fns-tz`.

## 6. Phases
1. ✅ **Setup**: Expo project, dependencies, git
2. ✅ **Main screen**: API client, current price, stats, list view, toggles (KM, MWh, 15min, Homme)
3. ✅ **Charts**: bar and line views, country comparison table
4. ✅ **Calculators**: planner (cheapest window), bill comparison
5. ✅ **Notifications**: planner reminders, cheap/expensive price alerts, background refresh
6. ✅ **Production + History**: Tootmine modal, price history back to 2013, cache
7. ✅ **Widgets** (code written, needs EAS build to test): SwiftUI widgets via apple-targets; they fetch prices from Elering themselves, so no App Group is needed
8. **Release**: ✅ icon + splash · ⬜ Apple Developer account ($99/yr) · ⬜ appleTeamId in app.json · ⬜ eas build · ⬜ TestFlight · ⬜ App Store

## 7. Things to decide
- ✅ Name: **Electro**. Palette: teal #00C2A8, amber #FFC233, violet #7C8CFF on night blue #0E1726. Icon still to do.
- Whether to show network fees (Elektrilevi võrgutasu) in the price, which would make the price
  shown the user's real total cost
- Whether LV/LT/FI production data is worth the ENTSO-E integration in v1
