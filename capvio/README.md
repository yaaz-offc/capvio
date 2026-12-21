# Capvio — Capture + Vision

**Report. Verify. Escalate. Resolve.**

A MERN demo pilot for civic grievance collection, assisted reporting, geospatial duplicate suggestions, deterministic prioritization, department routing, field-work management, mock escalation and citizen-confirmed resolution.

> **Important:** This is a demonstration application, not an approved or connected government grievance system. Department data and gateway acknowledgments are fictional. Camera/GPS evidence is not tamper-proof. This repository has not been tested against a live MongoDB instance in its creation environment.

## Prerequisites
- Node.js 20.19+ or 22+, npm
- MongoDB 7+ running locally, or MongoDB Atlas URI
- VS Code / terminal, a modern browser

## Windows / VS Code quick start
1. Unzip this archive; open the `capvio` folder in VS Code.
2. Open a terminal in that folder.
3. Run `npm install`.
4. Copy `server/.env.example` to `server/.env` and set a long random `JWT_SECRET` (32+ characters). Update `MONGODB_URI` if necessary.
5. Optionally copy `client/.env.example` to `client/.env`.
6. Start MongoDB (local service, Atlas or Docker).
7. (Optional) Seed: PowerShell `$env:SEED_PASSWORD='YourSecureDemoPassword123!'`; then `npm run seed -w server`.
8. Run `npm run dev` in the root. Open `http://localhost:5173`.

### Docker option (database only)
`docker compose up -d` then `npm install` and `npm run dev`. Docker is **optional**.

### Test/build commands
- `npm test`: Node built-in test runner via tsx, tests deterministic scoring, text similarity and geographic distance.
- `npm run build`: compiles TypeScript backend and builds React frontend.
- `npm run dev`: starts backend on port 4000 and frontend on port 5173.
- `npm run seed -w server`: creates example accounts and fictional departments.

### Seed credentials
These accounts exist **only after** running the seed command, all using the temporary `SEED_PASSWORD` environment value:

| Role | Email |
|---|---|
| Citizen | citizen@capvio.test |
| Operator | operator@capvio.test |
| Verifier | verifier@capvio.test |
| Admin | admin@capvio.test |

Use different credentials in deployed environments. Do not expose public access to demo role accounts.

## Functional vertical slices represented in source

| Feature | Implementation |
|---|---|
| Account registration/login | MongoDB users, bcrypt password hashes, HTTP-only JWT cookies, role guards |
| Citizen reports | Geolocation, browser camera, evidence upload, persisted report + master issue |
| Operator reports | Separate role, resident name, channel, locality, optional location/photo |
| Duplicate suggestions | MongoDB 2dsphere near query within 300m + category + Jaccard word similarity (0.15 threshold) |
| Priority | Deterministic safety/urgency/impact/age score, range 0–100 |
| Department recommendations | Fictional seeded locality/category mapping with admin override |
| Review/escalation | Admin review, assigned verifiers, gateway mock acknowledgments |
| Resolution | Verifier uploads after-photo; reporting citizen confirms or disputes; admin can reopen disputes |
| Maps | OpenStreetMap/Leaflet issue pins from MongoDB coordinates |
| Analytics | MongoDB aggregation; Recharts bar charts |
| Notifications | Stored in MongoDB; API retrieval and mark-read |

## Architecture

```
React + TypeScript / Vite / Tailwind
    ↓ cookie-authenticated REST API
Express + TypeScript / Zod / Mongoose
    ├── Auth + role middleware
    ├── Reports + Issues + proximity matching
    ├── Deterministic priority + department mapping
    ├── Verification + status events
    ├── Simulated gateway + assignments
    ├── Evidence → local uploads/
    └── Notifications + MongoDB aggregations
    ↓
MongoDB (GeoJSON Point, 2dsphere index)
```

A local, modular monolith. Uploads are stored under `server/uploads` when the server is run from its package directory. Use a secure object-storage adapter and malware scanning before production. The included code is a development proof of concept, not a hardened government deployment.

## API reference

All routes start with `/api`. Auth is via HTTP-only cookie. Admin/worker/operator routes enforce role checks on the server.

| Method | Endpoint | Role / behavior |
|---|---|---|
| POST | `/auth/register` | Public; citizen only |
| POST | `/auth/login` | Public |
| POST | `/auth/logout` | Session clear |
| GET | `/auth/me` | Logged-in profile |
| POST | `/evidence` | Multipart `image`, `kind` before/after |
| GET | `/issues/duplicates` | `lat`, `lon`, `category`, `description` |
| POST | `/reports` | Citizen / operator / admin |
| GET | `/reports/mine` | Personal / assisted history |
| GET | `/reports` | Admin or operator (scoped for operator) |
| GET | `/issues` | Stored issues; filter by `status`, `category` |
| GET | `/issues/:issueId` | Issue, status history, evidence, escalations |
| GET | `/departments` | Fictional seeded departments |
| GET | `/stats` | DB-derived current dashboard totals |
| GET | `/analytics` | Admin aggregation charts |
| GET | `/notifications` | User notifications |
| POST | `/notifications/:id/read` | Mark own as read |
| GET | `/verifiers` | Admin listing |
| POST | `/issues/:issueId/verify` | Admin, `{approved}` |
| POST | `/issues/:issueId/assign` | Admin, `{verifierId}` |
| POST | `/issues/:issueId/route` | Admin, `{departmentId}` |
| POST | `/issues/:issueId/escalate` | Admin, MOCK only |
| GET | `/tasks` | Verifier's assigned issues |
| POST | `/issues/:issueId/progress` | Verifier, `{note}` |
| POST | `/issues/:issueId/resolution` | Verifier, `{evidenceId, note}` |
| POST | `/issues/:issueId/confirm` | Reporting citizen, `{confirmed, note}` |
| POST | `/issues/:issueId/reopen` | Admin review of disputed issue |

## Known limitations / outstanding work
- **Not verified in this environment:** `npm install`, TypeScript compilation, automated tests, browser camera/GPS, and live MongoDB persistence, due to the package registry and database being unavailable. Run these locally before claiming working deployment.
- Camera/GPS browser features require localhost or HTTPS. Mobile and real-device testing is outstanding.
- The system does not integrate with any government services. All escalations are simulated.
- Local disk uploads are not production-grade; add signed cloud storage, malware checks, CSRF protections, privacy/access policies, and audit trails before real use.
- Error and security hardening, accessibility, end-to-end browser tests, resident privacy controls and concurrency protection remain to be completed.
- Consent, jurisdiction and public-sector approval must be addressed before use with real complaints.
- Assisted-mode print: use browser printing; a styled acknowledgment PDF is not implemented.
- Certain admin tools (user management, advanced dispute adjudication, physically verified location) are beyond this source MVP.

## License
Student/demo project scaffold. No representation of actual government endorsement.
