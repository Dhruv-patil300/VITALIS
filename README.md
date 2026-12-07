# Vitalis

A private daily wellness companion for skincare, meals, movement, and habits. Built as a phone-first React app with a small local API. It offers general wellness guidance only — never diagnoses or prescriptions.

## Run it

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173. The app works on its own: entries are stored in the browser and survive a reload or an offline spell.

### With the API (recommended)

```bash
py -3 -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -r backend/requirements.txt
npm run dev:all
```

Or start the two processes yourself:

```bash
backend/.venv/Scripts/python -m uvicorn app.main:app --reload --app-dir backend --port 8000
npm run dev
```

`npm run dev:all` starts both. The API stores data in `backend/vitalis.db` (SQLite, no setup, no server). The frontend stays usable when the API is off and syncs when it returns.

## What it does

- **Any recent day, not just today.** A week strip under the top bar opens the last two months, so a missed check-in can be filled in later.
- **Offline-first writes.** Every change is saved locally first and queued in `localStorage` when the API is unreachable. The queue is retried on reconnect, every 20 seconds, and at startup; the sidebar and top bar show how many changes are waiting.
- **Habits you can edit.** Rename, reorder, add, and delete habits without losing their history.
- **Goals that fit you.** Water glasses, daily movement, weekly movement, and a reminder time live in Settings instead of in the code.
- **A journal that comes back.** Skin notes are read from the API and listed on the Skincare page.
- **Nights, tracked lightly.** Log hours and how rested you felt; the day card and a two-week trend show the pattern without scoring it.
- **A month of context.** Insights adds a weekly review, five-week heatmap, mood, water and sleep trends, and per-habit consistency alongside the seven-day chart.
- **A dashboard in the middle.** Dashboard sits between Food and Move, as an equal tab. It is the week read as a shape — a seven-day ribbon with habit bars plus water and sleep marks, what the week is made of (habits, water, movement, nights), and this week next to last. Overview keeps the day, Insights keeps the month.
- **Quick actions.** `⌘K` / `Ctrl+K` (or the search button) opens a command palette: jump to any page or log water, a walk, a meal or sleep in a couple of keys.
- **Backups.** Settings can download a complete JSON backup and restore one, replacing both the browser data and the local API.
- **Mobile details.** Client-owned ids fall back safely outside secure contexts, so logging works over plain-HTTP LAN access; dialogs trap focus and close on Escape; installed builds show an update prompt instead of silently swapping shells.

## Phone and laptop

The layout is responsive down to 320px: seven equal tabs in the phone bottom bar (labels scale down and ellipsize rather than touching), and safe-area insets keep controls clear of notches. The page tint is a single static paint, so scrolling does not repaint a fixed background on a phone.

- **Same Wi-Fi, phone:** `npm run dev:all:lan`, then open `http://<laptop-ip>:5173` on the phone. Allow Node.js through Windows Firewall for private networks if it will not load.
- **Install on a phone:** build (`npm run build`) and serve the `dist/` folder over HTTPS, then use *Add to Home Screen*. The web manifest and service worker are already included.
- **Android app:** see the Capacitor workflow below.

The API only accepts loopback clients. A phone reaches it through the Vite proxy, not directly.

## GitHub Pages

Pushing to `main` builds and deploys the frontend to [https://dhruv-patil300.github.io/VITALIS/](https://dhruv-patil300.github.io/VITALIS/). In the repository's **Settings → Pages**, set the build and deployment source to **GitHub Actions**.

The Pages deployment hosts only the frontend; the API is deliberately local-only and is not deployed. Data on the hosted site stays in that browser's local storage and does not sync across devices. Do not expose the API publicly without adding authentication and a production data store.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Status of the local API |
| GET | `/api/summary?on=YYYY-MM-DD` | Everything logged for a day |
| GET | `/api/history?days=30` | Days with data, plus the latest profile |
| GET | `/api/habits` | Ordered habit definitions |
| PUT | `/api/habits` | Replace habit definitions (drops removed habits' logs) |
| POST | `/api/habits` | Upsert a habit check-in for a date |
| POST | `/api/habits/rename` | Rename a habit and its history |
| DELETE | `/api/habits/{name}` | Delete a habit and its history |
| POST | `/api/water` | Upsert daily water glasses |
| POST | `/api/mood` | Upsert the day's mood (1–5) |
| POST | `/api/sleep` | Upsert the night's hours and/or quality (1–5); an omitted field keeps its saved value |
| POST | `/api/routine` | Upsert a skincare routine step |
| POST | `/api/meals` | Log a meal (accepts a client id and date) |
| DELETE | `/api/meals/{id}` | Remove a meal |
| POST | `/api/workouts` | Log movement (accepts a client id and date) |
| DELETE | `/api/workouts/{id}` | Remove a movement session |
| GET/POST | `/api/skin-journal` | Read or save skin notes |
| GET/PUT | `/api/settings` | Read or save goals and reminder time |
| GET | `/api/export` | Full backup |
| POST | `/api/import` | Replace everything with a backup |
| POST | `/api/coach/suggest` | Rules-based general guidance, aware of today's numbers |

Set `VITALIS_DB` to move the SQLite file. Older databases are migrated in place (client ids on meals and workouts, habit definitions, mood, routine, settings).

## Tests

```bash
npm run test:api   # pytest, 19 tests
npm run test:web   # vitest, pure metric helpers
```

## Android (Capacitor)

Install Android Studio/SDK and JDK 21, enable USB debugging, and copy `.env.android.example` to `.env.android`. Run `adb reverse tcp:8000 tcp:8000` so the app's `localhost:8000` reaches your laptop.

```bash
npm run android:add       # first time only
npm run android:assets    # icons and splash from resources/
npm run android:debug     # debug APK
```

Release builds need an HTTPS API origin in `.env.production` (`VITE_API_BASE_URL`) and signing details via the `VITALIS_SIGNING_*` variables. Push registration is wired but needs a Firebase Android app configuration.

## Project layout

```
src/
  App.tsx              shell, day strip, dialogs
  styles.css           Tailwind v4 theme tokens + component styles
  types.ts             shared domain types
  lib/wellness.tsx     one state module: storage, sync, derived stats
  lib/api.ts           typed client with the offline outbox
  lib/metrics.ts       pure streak, heatmap and percentage helpers
  lib/date.ts          local-date helpers
  components/          shell, navigation, day strip, settings, onboarding
  pages/               Overview and the five detail pages
backend/
  app/store.py         SQLite schema, queries, export/import (stdlib only)
  app/main.py          FastAPI routes
  app/coaching.py      deterministic, non-diagnostic suggestions
```

## Privacy and safety

- No photo upload endpoint. A skin photo preview stays in the browser.
- Entries are saved locally and, when the API is running, to `backend/vitalis.db`.
- There is no account system; do not expose the API publicly.
- Backups contain your entries in plain JSON — keep them somewhere you trust.
- Not a substitute for medical advice or urgent care.
