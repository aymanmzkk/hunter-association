# Hunter Association

A management platform for the Hunter Association, set in the world of *Hunter x Hunter*. It keeps the registry of licensed Hunters, their missions, licences, ranks, achievements and statistics, and it produces official reports as PDF, print, Excel and CSV.

This is a fan project made for coursework (DAM2 · UD5, report generation). It is not affiliated with or endorsed by the rights holders of *Hunter x Hunter*. See [Images and licensing](#images-and-licensing).

---

## Main features

| Module | What it does |
|---|---|
| **Dashboard** | Live counts (Hunters, active Hunters, missions, completed, in progress, active and suspended licences), monthly activity, mission distribution, top Hunters, upcoming deadlines, recent activity, recent registrations and missions, quick links. An empty database shows an empty state instead of invented figures. |
| **Hunters** | Create, view, edit and delete Hunters. Search, filter by specialty, rank, status and licence, and sort. Card and table views. Each Hunter has a profile page with licence, rank progression, missions, achievements, XP ledger and activity history. |
| **Missions** | Create, edit and delete missions. Assign teams. Status workflow (Available → Assigned → In Progress → Completed / Cancelled). Search and filter. On completion, XP and reputation are paid automatically. |
| **Hunter Licenses** | Issue, edit dates, renew, suspend (with a reason), reactivate and revoke licences. Each licence is shown as a digital card. Licences past their expiry date become *Expired* automatically. |
| **Rankings & Achievements** | Live leaderboard (sort by XP, completed missions, achievements or reputation; filter by specialty), podium, published rank thresholds, achievement catalogue with the Hunters who hold each one. |
| **Statistics** | Hunters by specialty, rank and status. Most active Hunters. Missions by difficulty, category and status. Completion rate and average completion time. Licence distribution. Monthly registrations and completions, rewards paid and XP earned. Date-range filter. |
| **Reports Center** | Four reports built from the database, each with filters, an on-screen preview, print, PDF export and Excel/CSV export. |
| **Settings & Administration** | User accounts (create, edit, roles, activate/deactivate, password reset, delete), application settings, theme preference, database and runtime information, sample data compared with data created in the app. |

### Roles

* **Administrator**: full access.
* **Hunter**: sees their own dossier (profile, licence, missions, achievements, XP ledger), their assigned missions and the rankings. They can edit their origin, date of birth, description and portrait.

Permissions are enforced on the **server**. `requireAdmin` protects every admin router. Hunter endpoints (`/api/me/*`) take the Hunter id from the session, never from the request. A Hunter who calls an admin endpoint directly gets `403`. The client also hides the admin routes, but that is for convenience only, not security.

### Game rules (all calculated from data)

* **XP per completed mission** (paid to each assigned Hunter): E 100 · D 250 · C 500 · B 1,000 · A 2,000 · S 4,000.
* **Reputation per completion** (0–100 scale): E +1 · D +2 · C +3 · B +4 · A +6 · S +10.
* **Ranks** by total XP: Rookie 0 · Licensed 1,000 · Veteran 4,000 · Single Star 10,000 · Double Star 20,000 · Triple Star 35,000.
* **Achievements**: First Mission · Mission Specialist (5 completed in one category) · Veteran Hunter (10 completed) · Elite Hunter (20,000 XP) · Master of Exploration (3 Exploration missions) · High Reputation (≥ 85) · S-Rank Survivor · Star Hunter (10,000 XP).
* **No duplicate XP.** Every XP change is an `XPTransaction` row, and the pair `(hunterId, missionId)` is unique. Completion is final: a completed mission cannot be reopened, its team cannot change, and its difficulty is locked.
* **No duplicate achievements.** The pair `(hunterId, achievementId)` is unique.
* Only Hunters with **status Active** and an **Active licence** can be assigned to missions.

---

## Screenshots

![Login](docs/screenshots/login.png)

| | |
|---|---|
| **Dashboard**<br>![Dashboard](docs/screenshots/dashboard.png) | **Hunters**<br>![Hunters](docs/screenshots/hunters.png) |
| **Hunter profile**<br>![Hunter profile](docs/screenshots/hunter-profile.png) | **Missions**<br>![Missions](docs/screenshots/missions.png) |
| **Mission detail**<br>![Mission detail](docs/screenshots/mission-detail.png) | **Hunter licences**<br>![Licences](docs/screenshots/licenses.png) |
| **Rankings & achievements**<br>![Rankings](docs/screenshots/rankings.png) | **Statistics**<br>![Statistics](docs/screenshots/statistics.png) |
| **Reports Center**<br>![Reports](docs/screenshots/reports.png) | **My Dossier (Hunter view)**<br>![My Dossier](docs/screenshots/my-dossier.png) |

---

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts (UI charts), React Router |
| Backend | Node.js, Express 5, TypeScript (run with `tsx`), zod validation, JSON Web Tokens, bcryptjs |
| Database | SQLite through Prisma ORM 6 (migrations and seed) |
| Reports | **pdfmake** (PDF), **Chart.js** (report charts), **SheetJS / xlsx** (Excel), plain CSV |

The browser never touches SQLite. All data goes through the REST API in `server/`.

---

## Getting started

Requirements: **Node.js 20 or newer** (tested on Node 24) and npm.

```bash
# 1. Install dependencies for the server and the client
cd hunter-association
npm install            # root helper (concurrently)
npm run install:all

# 2. Configure the server environment
cp server/.env.example server/.env   # then edit JWT_SECRET
```

### Environment configuration (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `file:./hunter-association.db` | SQLite file, relative to `server/prisma/` |
| `JWT_SECRET` | — | Secret used to sign session tokens. **Set a long random value.** |
| `PORT` | `4000` | API port |
| `CLIENT_ORIGIN` | `http://localhost:5197` | Allowed CORS origin (the Vite dev server) |

### Database: migrations and seed

```bash
cd server
npx prisma migrate deploy   # create the database from prisma/migrations
npm run db:seed             # load the sample data (this wipes existing data)
```

Other commands:

* `npm run db:migrate`: create a new migration after editing `prisma/schema.prisma` (development).
* `npm run db:reset`: drop the database, re-apply all migrations and seed again.

Shortcut that runs install, migrations and seed in one go: `npm run setup` (from the project root).

### Run the application

```bash
# from the project root, start the API (port 4000) and the web app (port 5197) together
npm run dev
```

Open **http://localhost:5197**. Vite proxies `/api` and `/uploads` to the API.

To run them separately: `npm --prefix server run dev` and `npm --prefix client run dev`.

Production-style run: `npm run build` (builds `client/dist`), then `npm start`. Express serves the built client and the API together on port 4000.

### Demo login credentials (sample data)

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@hunter-association.test` | `admin1234` |
| Administrator (linked to Isaac Netero) | `netero@hunter-association.test` | `admin1234` |
| Hunter | `gon@hunter-association.test` | `hunter1234` |
| Hunter | `killua@`, `kurapika@`, `leorio@`, `biscuit@hunter-association.test` | `hunter1234` |
| Hunter (account **deactivated**, shows the blocked login) | `hisoka@hunter-association.test` | `hunter1234` |

These are demo passwords for local use only. Change them, or delete the accounts, before you deploy anywhere.

### Sample data

The seed script (`server/prisma/seed.ts`) creates 28 Hunters, 27 licences (including one suspended, one expired and one Hunter with no licence), 64 missions spread over the last 13 months, 8 accounts, and the achievement catalogue. It completes missions through the same `awardMissionCompletion()` function the API uses, so XP, reputation and achievements follow the same rules as live data. Each sample Hunter also starts with a *Prior service record* XP entry.

Every seeded Hunter, mission and licence has `isSample = true`. The interface shows these with a **SAMPLE** tag, and *Settings → System* counts sample records separately from records created in the app.

---

## Project structure

```
hunter-association/
├── package.json                 # root helpers: dev / setup / build / start
├── server/                      # Express + Prisma API
│   ├── prisma/
│   │   ├── schema.prisma        # data model
│   │   ├── migrations/          # SQL migrations
│   │   └── seed.ts              # sample data
│   ├── uploads/                 # uploaded portraits (git-ignored)
│   └── src/
│       ├── index.ts             # app bootstrap and route mounting
│       ├── auth.ts              # JWT, requireAuth, requireAdmin
│       ├── db.ts                # Prisma client, licence expiry sync, activity log
│       ├── lib/
│       │   ├── constants.ts     # enums, XP/rank/achievement rules
│       │   ├── progress.ts      # mission completion → XP → achievements
│       │   ├── reports.ts       # the four report builders
│       │   ├── serialize.ts     # API response shapes
│       │   ├── http.ts          # error handling, validation, date ranges
│       │   └── time.ts          # month bucketing helpers
│       └── routes/              # auth, me, hunters, missions, licenses,
│                                # rankings, dashboard, stats, admin (reports/users/settings)
└── client/                      # React + Vite front end
    └── src/
        ├── api/client.ts        # fetch wrapper with token handling
        ├── context/             # theme, toasts, auth/settings providers
        ├── hooks/               # useAsync, useDebounced
        ├── components/          # Brand (crest, portraits), LicenseCard, Layout,
        │   ├── ui/              # buttons, panels, modals, badges, states
        │   └── charts/          # Recharts wrappers (theme-aware)
        ├── pages/               # one file per module
        ├── reports/             # pdf.ts (pdfmake), charts.ts (Chart.js), excel.ts (SheetJS)
        ├── lib/                 # domain metadata, formatting
        └── types/
```

### Data model

`User` (login, role, optional link to a `Hunter`) · `Hunter` · `HunterLicense` (1:1 with Hunter) · `Mission` · `MissionAssignment` (Mission ↔ Hunter, unique pair) · `Achievement` · `HunterAchievement` (unique pair) · `XPTransaction` (ledger, unique per Hunter and mission) · `ActivityRecord` (audit trail) · `Setting` (key/value configuration).

What happens on delete:

* Deleting a Hunter removes their licence, assignments, achievements and XP ledger. A linked login is kept but unlinked.
* Deleting a mission removes its assignments. XP already paid stays in the Hunters' ledgers.

---

## Reporting libraries (UD5)

The client sends `GET /api/reports/:id?filters…` and the server returns one JSON object. A report builder (`server/src/lib/reports.ts`) loads **one** filtered dataset and derives everything from it: the table rows, totals, averages, percentages and chart series. So the table, figures and charts in a report always agree with each other and with the filters.

| Report | Filters | Calculations | Charts |
|---|---|---|---|
| **1 · Hunter Activity** | date range (activity period), specialty, rank, licence status | total Hunters, active Hunters, average completed missions, total XP (or XP earned in the period), most active Hunter | completed missions per Hunter, Hunters by specialty |
| **2 · Mission Performance** | created date range, difficulty, category, status, assigned Hunter | total, completed, pending, in progress, cancelled, completion %, rewards distributed | missions by status, missions by difficulty |
| **3 · Hunter License** | status, specialty, issue date range, expiry date range | total, active, suspended, expired, active % | status distribution, licences issued per year |
| **4 · Association Overview** | optional activity date range | KPIs, Hunters by specialty and rank, mission performance by difficulty, licence distribution, monthly activity, rewards, highlights | monthly activity, Hunters by specialty, missions by difficulty |

On the client:

* **Chart.js** (`client/src/reports/charts.ts`) draws each chart in the preview. For the PDF, it renders the chart off-screen at 2× pixel density and turns it into a PNG.
* **pdfmake** (`client/src/reports/pdf.ts`) builds the document:
  * **Header** on every page: Association logo, name, report title, generation date.
  * **Body**: applied filters, summary figures, highlights, charts, numbered tables with a totals row.
  * **Footer** on every page: Association identification, generation date, `Page X of Y`.
  * Table header rows repeat on each page and rows never split. Chart blocks never split. A table heading moves to the next page instead of being left alone at the bottom of a page. Reports with 8 or more columns switch to landscape.
  * If no records match the filters, the report says so instead of showing an empty table.
* **Print** sends the same PDF to a hidden iframe and calls `print()`, so the printed copy has the same page breaks and page numbers as the PDF.
* **SheetJS** (`client/src/reports/excel.ts`) exports a *Summary* sheet (filters and figures) plus one sheet per table, with row numbers, totals and auto-filter. **CSV** exports the main table as UTF-8 with a BOM, so Excel opens it correctly.

How I checked it: the filtered report *Mission Performance · Difficulty B · Completed* returned 10 records. The table, the summary figures (100% completion, 32,561,000 J distributed) and both charts showed the same 10 records, and the result matched a direct query of the API. All four reports exported to PDF (2–5 pages each). An empty filter combination produced the "No records match" message.

---

## Images and licensing

* **Logo:** the emblem in `client/public/brand/` (`hxh-logo.png`, `hxh-logo-light.png`, `favicon.png`) comes from an image supplied by the project owner. It is the *Hunter x Hunter* emblem and belongs to its rights holders. I only cropped it, made the background transparent, and made a light-stroke version for the dark theme. The app's palette (ink black, white, emblem red `#c52038`) is taken from it.
* **Character portraits:** the 28 portraits in `server/portraits/` were supplied by the project owner and are *Hunter x Hunter* artwork that belongs to its rights holders. They are imported automatically by the seed. To replace or add portraits:
  1. Put the image files in `server/portraits/` (PNG, JPG or WebP, 2 MB max each), named after the Hunter: `gon.jpg`, `killua.png`, `kurapika.webp`… (the email prefix), or the Hunter ID (`HA-0003.jpg`), or the full name (`gon-freecss.jpg`). The full list of names is in `server/portraits/README.txt`.
  2. Run `npm run portraits:import` inside `server/`. The seed (`npm run db:seed`) also runs it automatically.
  3. You can also upload a photo from the app at any time (*Hunters → Edit → Upload portrait*), or a Hunter can upload their own from *My Dossier*.
* **Mission photos:** the category photos in `client/public/missions/` are CC0 (public domain); sources and authors are listed in `client/public/missions/CREDITS.md`.
* Hunters without an image show a generated crest with their initials in their own colour.
* Character names come from the series and are used as sample data. All profile text is original.
* Fonts: Cinzel, Inter and JetBrains Mono (SIL Open Font License, bundled via `@fontsource`). Icons: Lucide (ISC). PDF font: Roboto (Apache 2.0, bundled with pdfmake).

## Security notes

* Passwords are hashed with bcrypt (cost 10). Password hashes never leave the server: `publicUser()` removes them from every response.
* Sessions are JWT bearer tokens that expire after 12 hours. On every request the server re-reads the user, so a deactivated account is locked out immediately.
* Every request body is validated with zod and returns errors for each field. Unique-key conflicts return `409` with a readable message.
* Uploads are limited to PNG, JPEG or WebP data URLs of 2 MB or less, saved under random file names.
* Login gives the same error for an unknown email and a wrong password, so it doesn't reveal which accounts exist.
