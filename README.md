# Logn: a fleet console demo

![CI](https://github.com/Don0909/vessel-data-dashboard/actions/workflows/ci.yml/badge.svg)

A month of simulated boat trips around Faxaflói bay, Iceland, turned into the two screens a small fleet needs: a **console** for the manager on shore and a **helm view** for the skipper on board, plus a **phone app** for the manager away from the desk. Python simulates the trips and decides every alert; a React app shows them on a 3D map, replays any trip, plays the fleet live on today's clock and shows week by week whether things are getting better.

**Live demo:** https://don0909.github.io/vessel-data-dashboard/ (the "Start here" card on the first page is a one-minute tour) · **Phone app:** https://don0909.github.io/vessel-data-dashboard/mobile/ · **Video walkthrough (2:36, captions):** https://youtu.be/1pUqW59jmKI · **Product notes:** [docs/product.md](docs/product.md): who it is for, what each screen should change, what I would measure and what comes next.

**Related project:** [Iceland Excursions](https://github.com/Don0909/reservas-excursiones-islandia) ([operator dashboard demo](https://don0909.github.io/reservas-excursiones-islandia/operator)), a full-stack booking app for day tours in the same bay. Its operator dashboard looks at the sea from the bookings side: which whale watching and RIB departures the forecast may cancel, and how many guests to contact.

> **Demo project.** Logn is not a real product. Every vessel, trip and reading is produced by the Python generator in this repository; the vessels are fictional and not affiliated with any real company or boat.

![A 26-second tour: the fleet overview with the Start here card, the fleet map, the hardest hit opened as a replay where the boat crosses the impact stretch, the week-by-week view, the live page with every boat's route and then one boat selected, the same hit at the helm at night and in daylight, and the phone app](docs/demo.gif)

| Fleet overview | Trip replay |
| --- | --- |
| ![Fleet overview: monthly figures, a 3D map with every trip and the hard hits, the vessel table and a maintenance warning](docs/screenshots/fleet.jpg) | ![Trip replay: the track coloured by impact level on a tilted map, the boat as an arrow, the active alert on the map, playback bar and charts](docs/screenshots/replay.jpg) |
| **Helm view** | **Alerts** |
| ![Helm view: speed over ground with the safe-speed band, last impact, heading and one message](docs/screenshots/helm.jpg) | ![Alerts list with filters in the URL](docs/screenshots/alerts.jpg) |
| **Live (simulated)** | **Week by week** |
| ![Live page: the route each boat has sailed so far, one boat selected with its route coloured by impact and its card, the boats out and the next departures](docs/screenshots/live.jpg) | ![Week by week: time above the safe speed and hard hits per vessel, with the finding that Lundi is sailing more safely](docs/screenshots/weekly.jpg) |

## What it shows

- **Start here:** a one-minute guided tour built from the data itself: the hardest hit, the same moment at the helm, the slow problem, what got better, and the live view.
- **Fleet overview:** the month in four figures; a 3D map with every trip and every hit of 3 g or more (select one to replay that moment); a vessel table with status, hard hits and a fuel-efficiency trend; a maintenance card when a vessel slowly burns more fuel than it used to; fuel use per trip against each boat's normal.
- **Trip replay:** the track on a tilted map, coloured by impact level, with the boat as an arrow that turns with its heading. Play, pause and scrub at 1, 4 or 16 minutes of the trip per second; the alert in progress shows on the map; speed (with limit and safe speed), fuel, impacts and roll share one time axis. Selecting an alert jumps to it, and a link can open a trip at a given second (`?t=`) or alert (`?alert=`).
- **Helm view:** a full-screen display for the skipper, readable from a couple of metres: speed over ground against the safe-speed band, the last hit against the limit, heading and a mini map, and **one message at a time**. A day mode for bright light.
- **Week by week:** for each vessel, the share of time under way above the safe speed and the hard hits, in four blocks of the month, with a plain-language finding when both fall clearly. Alerts say what went wrong on one trip; this says whether things are getting better.
- **Live (simulated):** Logn has no real boats, so this page plays the month on today's clock (same day of the month, same time of day). Boats at sea move on the map with the route each has sailed since leaving port, drawn faint; select a boat (on the map or in the list) to bring its route forward, coloured by impact, with its speed and a link to its helm view, and the selection stays in the URL. Readings arrive every 30 seconds, alerts appear the moment they happen, and the helm view can follow a boat on the same clock. The clock runs at 1×, 10× or 60×, and an empty sea at night offers to skip to the next departure.
- **Alerts and trips:** every alert or trip of the month, filtered by vessel, type or severity, with the filters in the URL so a view survives a reload and can be shared.
- **Phone app:** the fleet, the alerts and each alert's trip on a phone, still readable without signal. See [Phone app](#phone-app) below.

## How the data is made

`generator/` is plain Python 3.12 with no dependencies. For seed 42 it writes 430 trips for eight vessels in November 2026:

| Vessel  | Type                  | Timetable                                       | Cruise / max speed |
| ------- | --------------------- | ----------------------------------------------- | ------------------ |
| Kría    | Passenger boat        | Reykjavík ⇄ Akranes, three round trips a day    | 18 / 22 kn         |
| Hafdís  | Whale watching boat   | Loop in Faxaflói twice a day                    | 10 / 14 kn         |
| Súla    | Whale watching boat   | Longer loop in outer Faxaflói once a day        | 11 / 15 kn         |
| Lundi   | Rigid inflatable boat | Fast tour round the islands, three times a day  | 24 / 30 kn         |
| Teista  | Harbour workboat      | Buoy work off Reykjavík, twice a day on weekdays | 8 / 10 kn          |
| Sólveig | Fishing vessel        | Keflavík to the grounds off Garðskagi           | 9 / 11 kn          |
| Skarfur | Fishing vessel        | Keflavík to the grounds west of Garðskagi       | 8.5 / 10.5 kn      |
| Mávur   | Fishing vessel        | Akranes to the grounds off Akranes              | 9 / 11 kn          |

1. **Schedule.** Each day gets a sea state (calm, moderate or rough). Tours and fishing boats stay in port on rough days, and fishing boats take some days off; the ferry and the workboat go out in any weather.
2. **Simulation.** Every 30 seconds the boat moves along hand-drawn waypoints at a speed that follows the leg's target (never above the safe speed for the day's seas), slows down inside the harbours and is limited by how fast it can accelerate. The track drifts a little sideways so no two trips are identical.
3. **Derived readings.** Fuel burn follows a reference curve (idle + k × speed³) with noise; engine RPM follows speed; roll and pitch depend on the sea state. Impacts work like real onboard motion sensors: the sensor samples vertical acceleration many times a second and each 30-second reading keeps only the peak, in g, which grows with sea state and speed.
4. **Planted problems.** Some trips get one problem on purpose: an overspeed stretch, a fuel spike, a few minutes of heavy roll, a fouled hull that burns more fuel for the whole trip, or slamming (a fast boat hitting waves hard every minute for a few minutes).
5. **A habit that changes.** Until 14 November, Lundi's skipper keeps the throttle up in moderate seas, about 8 % over the speed guidance, and half of those trips slam into the waves. From the 15th the skipper sails at the guidance. This story has its own random generator, so it changes no other trip; the weekly view has to find it from the readings.
6. **Alerts.** The rules below run on the readings only. They never see the planted problems.

### Alert rules

| Alert         | Fires when                                                                                                     | Critical when   |
| ------------- | -------------------------------------------------------------------------------------------------------------- | --------------- |
| Overspeed     | speed is over the vessel's maximum for at least 2 minutes                                                      | over max + 2 kn |
| Heavy roll    | roll is over ±20° for at least 1 minute                                                                        | over 25°        |
| Fuel spike    | 5-minute average fuel burn is over 1.5× the expected burn for that speed, for at least 2 minutes, while moving | over 1.8×       |
| High fuel use | the trip's efficiency (fuel burned ÷ fuel expected at the speeds sailed) is over 1.3× the vessel's median, unless an overspeed or fuel spike already explains it | over 1.6×       |
| Impact        | a reading's peak vertical acceleration is 3 g or more; hits up to 2 minutes apart are one alert. If the boat was faster than the safe speed, the alert says so | 4 g or more     |

**Safe speed.** Each trip has a speed guidance for its vessel and its seas: 1.2× cruising speed in calm seas, cruising speed in moderate seas and 0.75× in rough seas, never above the vessel's maximum, rounded to half a knot. It is drawn on the speed chart. In the simulation skippers keep to it, except Lundi's habit in the first two weeks; planted slamming happens on a full-speed leg with the skipper pushing on above it. The weekly view counts a reading as above the safe speed when it is more than 1 kn over, so noise around the guidance does not count.

### Maintenance rule

One vessel gets slow wear on purpose: from a random day in the second week its hull fouls a little more every day, so it burns up to about 10 % more fuel by the end of the month. No single trip looks wrong; only the trend does.

- **Efficiency of a trip** = fuel burned ÷ fuel the reference curve expects at the speeds actually sailed (1.00 is healthy). Trips with a fuel alert are left out, because their extra fuel is already explained.
- **Baseline** = the vessel's median efficiency in the first week.
- Each day a straight line is fitted to the last 10 days of trips. If it stays **6 % or more above the baseline and rising for at least 3 days** up to the end of the month, the vessel needs a check of hull and propeller; 10 % or more is critical. A test checks, for several seeds, that only the vessel with planted wear is flagged.

Short dips of up to a minute do not split one problem into two alerts. The key test checks that, for several seeds, **every planted problem raises exactly its alert and no trip raises any other**. The same seed always writes byte-identical files. The data itself is not kept in git: only the SHA-256 hash of every file is (`generator/data-manifest.json`), and CI fails if the generator no longer produces exactly those files. The deploy generates the data fresh and runs the same check.

## Phone app

`mobile/` is the same fleet in a phone app for the manager away from the desk, built with Expo and React Native. **Web version:** https://don0909.github.io/vessel-data-dashboard/mobile/ (open it on a phone, or with the browser's phone view).

| Fleet | Alerts | Alert |
| --- | --- | --- |
| ![Fleet on a phone: the month in four figures, the vessel that needs a hull check and every vessel with its hard hits](docs/screenshots/mobile-fleet.jpg) | ![Alerts on a phone: filters by severity and vessel, then every alert with its badge, vessel and message](docs/screenshots/mobile-alerts.jpg) | ![One alert on a phone: the trip drawn north up with the alert stretch in red, and speed over the trip with the 30 kn limit](docs/screenshots/mobile-alert.jpg) |

- **Fleet:** the month in four figures, the vessels that need a check first, then every vessel with its status and hard hits. A vessel opens its alerts.
- **Alerts:** filtered by severity or vessel, newest first.
- **Alert:** the message, the trip drawn north up with the alert's stretch in red, the reading behind the alert over the whole trip with its limit, and the peak, limit, duration and sea.
- **No signal, still useful.** Every file is kept on the phone after it loads. Without a connection the app shows the last copy and says how old it is, instead of an empty screen.

It reads the same JSON files the console publishes and imports the console's types and helpers from `web/src` (fleet totals, alert labels and filters, date formats) instead of copying them, so both apps count and word things the same way. The charts are SVG drawn by hand with `react-native-svg`; there is no map: the track drawing is enough to see where something happened, and it needs no map library, tiles or key.

## Running it

Requirements: Python 3.12 and Node.js 26 (pinned in `.nvmrc`).

```bash
git clone https://github.com/Don0909/vessel-data-dashboard.git
cd vessel-data-dashboard

# Generator
cd generator
python3 -m unittest
python3 -m vessel_data --seed 42      # writes web/public/data (not kept in git)

# Web app
cd ../web
npm ci
npm run dev                            # http://localhost:5173
```

Other commands in `web/`: `npm run data` (same as the generator line above), `npm run test`, `npm run lint`, `npm run format:check`, `npm run build`, `npm run size` (after a build: the first page load against its budget) and `npm run e2e` (Playwright; run `npx playwright install chromium` once first).

Phone app, in `mobile/`: `npm ci`, then `npm start` (scan the QR code with Expo Go) or `npm run web`. Also `npm run test`, `npm run lint`, `npm run typecheck`, `npm run format:check` and `npm run build:web`.

The GIF above is made from frames taken by `web/scripts/make-demo-frames.mjs` (the comment at its top has the ffmpeg line), so it can be remade after a change to the screens.

If you change the generator on purpose, update the hashes with `python3 -m vessel_data --seed 42 --write-manifest data-manifest.json` and commit them.

## Tech stack

| Area     | Tools                                                                   |
| -------- | ----------------------------------------------------------------------- |
| Data     | Python 3.12 standard library, `unittest`                                |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query     |
| Map      | MapLibre GL in 3D: OpenFreeMap vector tiles (OpenStreetMap data) and open Terrarium elevation tiles, no API key; a flat SVG drawing when WebGL is missing |
| Charts   | Hand-built SVG with `d3-scale` and `d3-shape`                           |
| Phone    | Expo, React Native, Expo Router, `react-native-svg`, AsyncStorage for the offline copy; Jest and React Native Testing Library |
| Design   | Screens drafted in Google Stitch; colours from Wada Sanzo's *A Dictionary of Color Combinations* |
| Quality  | Vitest, Testing Library, Playwright (desktop, phone and no-WebGL runs), axe accessibility checks, a size budget, ESLint, Prettier, GitHub Actions, GitHub Pages |

## Design decisions

- **Two users, two screens.** A fleet manager compares boats and trips at a desk; a skipper glances at one screen between waves. The console shows everything and lets you dig in; the helm view shows one number per panel and one message, chosen by priority (alert in progress, critical first; else speed advice; else "within limits").
- **One problem, one alert.** A trip that ran too fast obviously used more fuel, so the whole-trip fuel rule does not repeat it. A test checks, for several seeds, that every planted problem raises exactly its own alert and nothing else.
- **Speed is the skipper's choice, efficiency is the boat's.** The whole-trip fuel rule compares fuel burned with what the boat should need at the speeds it sailed, the same measure as the maintenance rule. Fuel per mile would blame the hull for a fast trip; how fast boats go is what the weekly view is for.
- **Show whether it gets better.** Single alerts cannot tell a manager if a talk with a skipper worked. The weekly view counts time above the safe speed and hard hits per vessel, and writes a finding only when both fall clearly. It says what changed, never why.
- **A live view without a live fleet.** Rather than fake a feed, the live page replays the month on today's clock and says so on screen. Its clock is shared with the helm view through the browser tab, and alerts appear when the simulated time passes their start, so nothing is computed twice.
- **Alerts say what to do.** An impact alert gives the speed the boat was doing and the safe speed for those seas; the maintenance alert says what to check.
- **Alerts are computed in Python, not in the browser.** The rules live in one place, are tested there, and the web app only shows their results. Each alert keeps its window, peak value and threshold, so the page can explain exactly why it fired.
- **Impacts as the peak of each reading.** Real motion sensors sample many times a second and report peaks; storing the hardest hit of each 30-second window keeps the data small without hiding the hits.
- **A trend, not a threshold, for maintenance.** Hull fouling never makes one trip look wrong. A straight line over the last 10 days, checked against the vessel's own first week, catches it days before it gets expensive, and stays quiet for one bad trip.
- **3D map without an account.** MapLibre GL with OpenFreeMap vector tiles and open elevation tiles: no API key to leak or pay for. The base style is repainted with the theme's colours, the relief is shaded only on land (the elevation tiles include the sea floor, which turned the sea patchy grey), the map loads only on the pages that use it, and without WebGL the track is drawn flat. On the trip and live maps the land is shaded but not raised, so an island never hides a stretch of a route from the tilted camera; the fleet map keeps the raised relief.
- **Static JSON, generated at deploy.** The data never changes while the page is open, so the site is a set of files any static host can serve. Hundreds of trip files would bloat the git history, so git keeps only their hashes and the deploy regenerates them and checks every hash.
- **Hand-built charts.** Drawing the SVG directly gave full control over the shared time axis, alert shading, the synchronised crosshair, bars for impacts, keyboard access and colours.
- **Colours from Wada Sanzo.** The palette comes from *A Dictionary of Color Combinations*: combination 139 (Deep Indigo, Salvia Blue, Neutral Gray) for the console, plus colours from combinations 155, 211 and 232 that share its Deep Indigo for the data series and alert levels. A script checks that every text colour reaches 4.5:1 on every surface and that the series stay apart for the common kinds of colour blindness; where a Wada colour fell short, a slightly lighter or darker tint is used and the original stays for marks. The helm's day mode turns the same family around.
- **Phones.** Lists turn into cards, charts redraw to the screen width, and maps never capture page scrolling: two fingers (or Ctrl and the wheel) move them.

## Known limitations and next steps

- The data is simulated and the routes are hand-drawn; the fuel, motion and impact models are simple, and slamming and wear are planted on purpose.
- The live page and the helm view replay simulated trips on today's clock; nothing is connected to a boat.
- Readings every 30 seconds are too coarse for real roll and pitch, which change within seconds.
- The 3D map needs WebGL and a few hundred kilobytes; on old phones it is slower.
- The phone app has been tested in the browser and with Jest, not yet on a real iPhone or Android phone through Expo Go; there are no push notifications.
- Next, in order (more in [docs/product.md](docs/product.md)): acknowledging alerts with a note, a weekly summary sent to the manager, real ingestion from an on-board logger, a page for each skipper, and the helm view as an offline tablet app.

## AI-assisted development

I built this project with an AI assistant (Claude). I set the goals and the rules, designed the screens (first drafts in Google Stitch), reviewed the code, ran it, and kept what passed the tests and my own checks in the browser. Several decisions came from problems found while testing: fouled-hull trips that also triggered the fuel-spike rule, heavy roll that dipped under the limit and split one alert in two, a maintenance test that showed one bad trip could fake a trend, a sea that looked patchy grey until the relief shading was moved under the water, a ferry that ignored the safe speed in rough seas until the weekly numbers showed it, a fuel rule that mistook a fast trip for a fouled hull, and a breadcrumb link that the axe check found was told apart from its text by colour alone.
