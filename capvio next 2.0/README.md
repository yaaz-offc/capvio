# CAPVIO NEXT

A professional, responsive civic issue reporting and resolution system built with **React + TypeScript + Vite + Express + MongoDB**.

## What works

- Citizen issue submission (including optional photo and geolocation)
- Dashboard with live counts, trends and critical cases
- Transparent rule-based urgency scoring with reasons
- Duplicate suggestions and report linking using a ~250 m proximity check where GPS coordinates exist, or conservative location/title matching
- Review, assign, start work, resolve and reopen issues
- Citizen approval/dispute of repairs
- Team operations dashboard and workload metrics
- Recorded event timeline and searchable/filterable report register
- Responsive desktop/mobile layout and fictional seed data

**Important:** The assisted triage is rules-based, not trained AI. The three role options are **demo workflow views only**, not authentication or security boundaries. This is an educational prototype, not a production deployment for a government agency. Map coordinates are optional and entered directly; no map API is required.

## Requirements

- Node.js 20.19+ or 22+
- npm
- Local MongoDB Community Server running on port 27017 (or MongoDB Atlas URI)

## Quick start (Windows PowerShell)

1. Extract `capvio-next.zip`, then open the `capvio-next` directory in VS Code.
2. Make sure MongoDB is running locally.
3. Open the VS Code terminal in the project root and run:

```powershell
npm install
Copy-Item server/.env.example server/.env
npm run seed
npm run dev
```

4. Open **http://localhost:5173**.
5. The API runs at **http://localhost:4000/api/health**.

If you use Atlas, edit `server/.env` to set `MONGODB_URI` before seeding.

## Demo walkthrough

1. Open **Overview** to see sample issues.
2. Open **New report**, submit a report with a nearby location and relevant hazard words.
3. Open **All reports** and click the newly submitted issue.
4. As **Coordinator**, assign it to a team or mark it under review.
5. As **Field Team**, start work, then provide a resolution note and close the issue.
6. As **Citizen**, accept the repair or dispute it to reopen the report.
7. Inspect **Field operations**, **Insights**, and the **activity timeline**.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Run client and API together |
| `npm run seed` | Reset and seed demo data (deletes previous issues/teams!) |
| `npm run build` | Build frontend |
| `npm run start` | Run API only |

## Directory structure

```text
capvio-next/
  client/
    src/App.tsx       # UI, forms, dashboards, issue drawer
    src/styles.css    # Responsive design system
    src/main.tsx
    index.html
    vite.config.ts
  server/
    src/index.ts      # API
    src/models.ts     # MongoDB schemas
    src/logic.ts      # Priority score, proximity match
    src/seed.ts       # Fictional demo data
    .env.example
  package.json
```

## Production hardening backlog

Before accepting real citizen reports, add secure login and verified RBAC (roles shown in demo are not enforced); rate limiting; antivirus/file validation and object storage for photos; moderation; encryption and privacy safeguards; admin approval of duplicate merging; transactional workload accounting; pagination/indexes; audit immutability; notification delivery; accessibility testing; reliable GPS/map integration; and backup/recovery. Current `cors` policy is configured for local development.

## API reference

- `GET /api/health`
- `GET /api/meta`
- `GET /api/dashboard`
- `GET /api/teams`
- `GET /api/issues?search=&status=&category=&zone=`
- `POST /api/issues`
- `PATCH /api/issues/:id/assign`
- `PATCH /api/issues/:id/status`
- `PATCH /api/issues/:id/verify`

**Note:** the seed resets all project demo data. All names and incident details are fictional examples; the application does not claim actual municipal integration.
