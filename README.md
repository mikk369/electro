# ⚡ Electro

Estonian electricity exchange prices (Nord Pool via Elering) on iPhone: live price, charts, country
comparison, calculators, alerts, production data, history back to 2013, and home-screen widgets.

Built with Expo (React Native + TypeScript). See [PLAN.md](PLAN.md) for the full plan.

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
