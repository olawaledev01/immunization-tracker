# ImmuniTrack: Immunization Tracker

[![CI](https://github.com/olawaledev01/immunization-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/olawaledev01/immunization-tracker/actions/workflows/ci.yml)

A full-stack **TypeScript** app for tracking childhood immunizations. It registers children, calculates every vaccine's due date from the date of birth, records doses, and shows which children are behind and need follow-up.

**Stack:** React 19 + Vite + Tailwind CSS v4 (client) · Express 5 + Zod (API) · SQLite via Node's built-in `node:sqlite` · shared TypeScript types and domain logic used by both sides.

## Features

- **Dashboard:** registered children, overall coverage, overdue doses and doses given this month. It has a follow-up worklist (overdue / due in 14 days) with tap-to-call phone numbers and one-click dose recording, plus a **coverage-by-vaccine chart** against the 90% WHO target, with a table view.
- **Reminders & export:** compose an SMS reminder for a guardian (copy it, or open it in the phone's SMS app) and export the worklist or patient list as CSV for Excel, with formula-injection protection.
- **Patients:** search by name, guardian or phone. Filter by *behind* or *up to date*, sort by name, age or coverage, and see each child's next dose and a coverage meter.
- **Catch-up scheduling:** minimum intervals between doses in a series, a grace period and age limits (see below).
- **Patient record:** profile, a progress bar for the whole schedule, and the schedule grouped by visit (birth, 6, 10 and 14 weeks, 6, 9 and 15 months). Record, edit or remove doses with batch/lot number, health worker and AEFI notes. **Print** the immunization card.
- **Reports:** doses given per month and on-time rate (within 7 days of due), with median delay and new registrations, over the last 6, 12 or 24 months. Each chart has hover details and a table view.
- **Vaccine schedule:** a reference page listing the schedule the app uses.
- Validation on both client and server, with per-field error messages. A dose can't be dated in the future or before birth, and a date of birth can't be moved after a recorded dose.
- Accessible: status always uses an icon plus a label, never color alone. Dialogs are keyboard-friendly, the layout is responsive, and light and dark themes follow the OS.

## Getting started

Requires **Node.js 22.13+** (for `node:sqlite`).

```bash
npm install
npm run seed      # creates data/immunization.db with 22 sample children (resets existing data)
npm run dev       # API on :3000 + UI on http://localhost:5173 (hot reload)
```

Production build:

```bash
npm run build     # typecheck + build client into dist/client
npm start         # serves API and UI on http://localhost:3000 (PORT=xxxx to change)
```

Other scripts: `npm test` (unit + API tests), `npm run typecheck`.

## Project structure

```
shared/                 Code used by both client and server
  types.ts              Domain types (Patient, Dose, ScheduleItem, DashboardData…)
  vaccines.ts           The immunization schedule (edit this to match your country)
  schedule.ts           Due-date and status calculation, coverage summary
  dates.ts              Time-zone-safe calendar date helpers
  schedule.test.ts
server/
  index.ts              Entry point
  app.ts                Express app and REST routes
  db.ts                 SQLite repository (schema, queries)
  validation.ts         Zod request schemas
  seed.ts               Sample data generator
  app.test.ts           API tests
client/
  index.html
  src/
    main.tsx            Router setup
    api.ts              Typed API client
    pages/              Dashboard, Patients, PatientDetail, Reports, Schedule
    components/         Layout, modals, forms, chart, UI primitives
    lib/                Formatting helpers, useAsync hook
```

## API

| Method | Path | Description |
|---|---|---|
| GET | `/api/vaccines` | The vaccine schedule |
| GET | `/api/patients?q=` | List and search patients, with schedule summary and next dose |
| POST | `/api/patients` | Register a patient |
| GET | `/api/patients/:id` | A patient with their full computed schedule |
| PUT | `/api/patients/:id` | Update a patient |
| DELETE | `/api/patients/:id` | Delete a patient and their doses |
| POST | `/api/patients/:id/doses` | Record a dose (replaces an existing record for the same vaccine) |
| DELETE | `/api/patients/:id/doses/:doseId` | Remove a dose record |
| GET | `/api/dashboard` | Totals, coverage per vaccine, follow-up worklist |
| GET | `/api/reports?months=12` | Monthly doses given, on-time rate and registrations (6, 12 or 24 months) |

Validation errors return `400` with `{ error, fieldErrors: { field: message } }`.

## How statuses work

Each vaccine is due at `date of birth + recommended age`:

| Status | Meaning |
|---|---|
| **Given** | A dose has been recorded |
| **Overdue** | The due date has passed and no dose is recorded |
| **Due soon** | Due today or within the next 14 days |
| **Upcoming** | Due later |
| **Missed** | Past the vaccine's age limit (e.g. OPV 0 after 2 weeks), so no longer given |

### Catch-up rules

- Doses in a series (Penta, OPV, PCV, Rota, Measles) must be **at least 28 days apart**. If a dose is given late, the next dose's due date moves back to keep that gap, and the record shows "Catch-up: due …".
- A dose recorded up to **4 days early** still counts (grace period). Anything earlier is rejected with the earliest valid date.
- Some vaccines have **age limits**: BCG up to 12 months, OPV 0 and HepB birth dose within 2 weeks, Rotavirus up to 24 months. Past the limit the dose is *missed*: it no longer appears as overdue, but still counts against coverage.

**Coverage** is the share of doses *already due* that have been given. A newborn isn't counted as behind on a dose due at 9 months.

## Notes

- The schedule in `shared/vaccines.ts` is based on the WHO EPI routine childhood schedule, for demonstration. Check it against your national schedule.
- Patient records are sensitive. Before any real use, add authentication, role-based access, audit logging and backups.
