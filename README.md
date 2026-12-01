# ⚡ Electro

Estonian electricity exchange prices (Nord Pool via Elering) on iPhone: live price, charts, country
comparison, calculators, alerts, production data, history back to 2013, and home-screen widgets.

Built with Expo (React Native + TypeScript). See [PLAN.md](PLAN.md) for the full plan.

## What's in the app

- **Main screen:**
  - List, bar and line chart views. The current hour is highlighted and auto-scrolled into view.
  - The ⋮ menu opens Settings.
  - Your choices are remembered: view, KM (VAT), MWh, 15min.
- **Võrdlus:** EE / LV / LT / FI table for today or tomorrow, with daily averages.
- **Kalkulaator:**
  - **Planeeri:** enter power, duration and "mitte enne kella". It finds the cheapest time, which can run past
    midnight, and shows the cost, the saving versus the most expensive time, and the cost if you start right away.
    **Telli teavitus** sends you a reminder before the start.
  - **Arve:** compares the exchange package against a fixed package using the last 30 days of real prices and your
    usage profile (ühtlane / päev / õhtu / öö).
- **Teavitused:** "soodne hind algab" and "kallis hind algab" alerts, using thresholds you set in Settings.
- **Tootmine:** Estonia's renewable %, total MW, consumption and import/export. It has a bar or donut view, an hourly
  table for today, and 7/30/90-day history.
- **Ajalugu:** daily, monthly or yearly price averages back to 2013, with countries you can switch on and off. The
  first full load takes about 2 seconds, and past years are then saved on the phone.
- **Widgets:** a small current-price widget and a medium/large chart widget. Both fetch prices themselves and have a
  refresh button.
- **App icon and splash screen:** a yellow ⚡ inside a teal ring on night blue.

## Run on your phone (Expo Go)

```powershell
npm install
npx expo start
```

Scan the QR code with the iPhone camera. Use a **PowerShell** terminal, because Git Bash doesn't show the QR code.
Sign in to the same Expo account in the CLI (`npx expo login`) and in Expo Go.

Expo Go can't run the widgets or background refresh. Everything else works.

## Build the real iOS app (no Mac needed)

1. Join the Apple Developer Program ($99/yr).
2. Add your Team ID to `app.json` → `expo.ios.appleTeamId` (needed for the widget target).
3. `npx eas-cli@latest build --profile development --platform ios`: a dev build with widgets, installed via QR code.
4. `npx eas-cli@latest build --profile production --platform ios`, then `npx eas-cli@latest submit -p ios` for TestFlight / App Store.

## Project layout

```
src/app/            screens: index (main), compare, calculator, production, history, settings
src/api/            Elering prices, history aggregation (cached), production data
src/lib/            time (Tallinn tz), price math, alerts, background task, widget reload
src/state/          settings (persisted) + shared prices
src/components/     list, charts (svg), buttons, ui
targets/widget/     SwiftUI home-screen widgets (small price + medium/large chart)
```

Data: [Elering dashboard API](https://dashboard.elering.ee/api). No key needed.
