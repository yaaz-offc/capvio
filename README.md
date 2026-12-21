# Capvio — Capture + Vision

**Report. Verify. Escalate. Resolve.**

A civic grievance platform made for Indian citizens. Citizens report local problems in their own language, track their complaint with a reference number, and confirm when the repair is done.

> **Important:** This is a demonstration application. It is not connected to any government grievance system. Department names, routing and escalation acknowledgments are demo data only.

## What citizens can do

- Report problems in **English, हिंदी or தமிழ்** (language switcher in the top bar).
- Report **without a photo or GPS**. Photo and GPS are optional. Area name and description are enough.
- Pick from 11 common Indian complaint types: roads and potholes, street lights, garbage, drainage and sewage, drinking water, stray animals, public toilets, parks, electricity and wires, encroachment, others.
- Select city and area: Chennai, Coimbatore, Madurai, Tiruchirappalli, Salem, Tirunelveli, or Other.
- Sign in with an **email or a 10-digit Indian mobile number**.
- **Track any complaint** with its `CAP-...` reference number from the home page. Public tracking hides who reported.
- Get a **duplicate suggestion** when a similar open complaint exists in the same category and locality (or within 300 m when GPS is on).
- **Confirm or dispute** the repair after the field worker uploads proof.

## Office roles

| Role | What it does |
|---|---|
| Citizen | Report, track, confirm or dispute the repair |
| Operator | Register assisted complaints (desk, phone, paper) for people without a smartphone |
| Verifier (field worker) | See assigned tasks, add progress notes, upload after-repair photo |
| Admin | Verify or reject, assign a field worker, select department, simulate escalation, reopen disputed issues, see analytics |

## Requirements

- Node.js 20.19+ or 22+
- MongoDB 7+ running locally on port 27017 (or a MongoDB Atlas URI)

## Quick start

```bash
npm install
# server/.env is required. Copy the example if you do not have one:
# cp server/.env.example server/.env   (then set a 32+ character JWT_SECRET)

# Create demo accounts, Indian department mappings and sample complaints:
SEED_PASSWORD='YourDemoPassword123' npm run seed -w server

npm run dev
```

Open **http://localhost:5173**. The API runs on **http://localhost:4000**.

> The seed sets the demo account passwords to `SEED_PASSWORD`. Use a different password for any real use. The seed never deletes citizen complaints. It only adds or updates demo records.

## Demo accounts

| Role | Email | Mobile |
|---|---|---|
| Citizen | citizen@capvio.test | 9000000001 |
| Operator | operator@capvio.test | 9000000002 |
| Verifier | verifier@capvio.test | 9000000003 |
| Admin | admin@capvio.test | 9000000004 |

All demo accounts use the `SEED_PASSWORD` you set. Sign in with the email or the mobile number.

## Demo walkthrough

1. Open the home page. Switch the language to हिंदी or தமிழ், and back.
2. Sign in as Citizen (`9000000001`).
3. Open **Report issue**. Choose a category, city and area, describe the problem, and submit. Photo and GPS are optional.
4. Copy the reference number and use **Track complaint** (or the home page box) to see its status.
5. Sign in as Admin (`9000000004`). Open **Administration**: Verify, assign the Verifier, choose a department, and simulate escalation.
6. Sign in as Verifier (`9000000003`). Open **My tasks**: update progress and upload a repair photo.
7. Sign back in as Citizen. Open **My complaints → Details** and confirm or dispute the repair.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start API and web app together |
| `npm run build` | Build server and client |
| `npm test` | Run server unit tests |
| `npm run seed -w server` | Add Indian department mappings, demo accounts and sample complaints |

## Project layout

```text
client/                 React + TypeScript + Vite + Tailwind
  src/App.tsx           Routes, landing, login, register, shell
  src/pages.tsx         Dashboard, report form, track box, map, details, admin, tasks, analytics
  src/i18n.tsx          English, Hindi and Tamil text
  src/api.ts            API client and shared types
  src/style.css         Styles
server/                 Express + TypeScript + Mongoose
  src/index.ts          REST API
  src/models.ts         MongoDB models
  src/logic.ts          Categories, cities, priority score, similarity, mobile number check
  src/auth.ts           JWT cookie session and role guard
  src/seed.ts           Indian departments, demo accounts, sample complaints
  src/logic.test.ts     Unit tests
about project/          Project report
```

## API summary

All routes start with `/api`.

| Method | Endpoint | Access |
|---|---|---|
| GET | `/health`, `/meta` | Public |
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Public |
| GET | `/auth/me` | Logged in |
| GET | `/track/:reference` | Public |
| POST | `/evidence` | Logged in (JPG/PNG/WebP up to 5 MB) |
| GET | `/issues/duplicates` | Logged in |
| POST | `/reports` | Citizen, operator, admin |
| GET | `/reports/mine` | Logged in |
| GET | `/reports` | Admin, operator |
| GET | `/issues`, `/issues/:id`, `/stats`, `/departments`, `/notifications` | Logged in |
| GET | `/analytics`, `/verifiers` | Admin |
| POST | `/issues/:id/verify`, `/assign`, `/route`, `/escalate`, `/reopen` | Admin |
| GET | `/tasks` | Verifier |
| POST | `/issues/:id/progress`, `/resolution` | Verifier |
| POST | `/issues/:id/confirm` | Reporting citizen or operator |

## Demo limitations

- Escalation is simulated. No data goes to any government office.
- Local disk photo uploads are for development only. Use secure storage and virus scanning before real use.
- The priority score is a transparent rule-based score, not trained AI.
- Add rate limits, privacy policy, consent and audit logging before any real citizen use.
