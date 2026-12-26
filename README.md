# AssetDesk

**Office Equipment Lending & Tracking System** built with the MERN stack (MongoDB, Express.js, React.js, Node.js) for the Frigga Cloud Labs technical assessment.

- **Project Documentation (PDF):** [docs/AssetDesk_Project_Documentation.pdf](docs/AssetDesk_Project_Documentation.pdf)
- **Live Frontend:** https://assetdesk-client.onrender.com
- **Live Backend API:** https://assetdesk-api-qico8.onrender.com
- **GitHub Repository:** https://github.com/sanyamm27/frigga-assetdesk

---

## Table of Contents

- [Documentation](#documentation)
- [Project Description](#project-description)
- [Features](#features)
- [Technology Stack and Architecture](#technology-stack-and-architecture)
- [Installation and Execution](#installation-and-execution)
- [Screenshots](#screenshots)
- [Testing and Known Limitations](#testing-and-known-limitations)
- [Code0 Usage Experience](#code0-usage-experience)

---

## Documentation

Full project and AI-usage documentation is available in the `docs/` directory:

- [Project Documentation](docs/AssetDesk_Project_Documentation.pdf) — Complete 12-page technical assessment report covering system architecture, database design, RBAC permissions, authentication/security controls, concurrency safeguards, verified test results, deployment configuration, and application screenshots.
- [Code0 Development Usage Report](docs/AssetDesk_Code0_Usage_Report.pdf) — 4-page report documenting how Code0 assisted with codebase auditing, concurrency/data-integrity investigation, and second-pass verification, including independent verification evidence and role separation.

---

## Project Description

AssetDesk is a full-stack web application designed to replace manual spreadsheets and ad-hoc equipment sign-out logs in an organization. Tracking laptops, monitors, cameras, and accessories manually often leads to double-bookings, unclear asset custody, missed return dates, and accidental deletion or deactivation of records with active loans.

AssetDesk provides a centralized, concurrency-safe inventory and lending workflow for:
- **Administrators (`admin`)**: IT/operations leads who manage equipment inventory, team members, user accounts, and lending workflows.
- **Operators (`operator`)**: Front-desk or support staff who monitor dashboard metrics, view inventory and minimized member details, and issue or return equipment.

---

## Features

- **Authentication and Session Management:** Server-side sessions stored in MongoDB (`express-session` + `connect-mongo`), `HttpOnly` session cookies, environment-aware `Secure` and `SameSite` settings, session ID regeneration on login and password change, session destruction on logout, and automatic expired-session handling on the frontend.
- **Role-Based Access Control (Admin and Operator):** Reusable `requireAuth` and `requireRole` middleware that revalidates account existence, `isActive` status, `role`, and `sessionVersion` on every authenticated request; admin-only user management (`GET /api/users`, `POST /api/users`, `PATCH /api/users/:id`) with protection against disabling or demoting the last active admin; and field minimization for operators on member and loan responses.
- **Asset Management:** Create, edit, and delete equipment (Admin); view inventory, search by name or asset tag, filter by category and status, and view **Current Holder** derived from active loans.
- **Member Management:** Create, edit, and deactivate team members (Admin); search by name, employee ID, or email (Admin); filter by department; and preserve loan history while blocking deactivation of members holding active loans.
- **Equipment Issue and Return Workflows:** Transactional loan issuance (`POST /api/loans`) and return (`PATCH /api/loans/:id/return`) using MongoDB replica-set transactions and atomic conditional updates to prevent double-borrowing, double-returns, and stale-state races.
- **Loan History and Status Tracking:** Filterable loan table (**All**, **Active**, **Returned**, **Overdue**) with pagination and search across asset and member fields.
- **Due-Soon and Overdue Loan Monitoring:** IST (`Asia/Kolkata`) calendar-day normalization for `YYYY-MM-DD` due dates, dynamic `isOverdue` computation, `GET /api/loans/overdue`, and `GET /api/loans/due-soon`.
- **Dashboard and Asset Availability Overview:** Live KPI cards (Total, Available, Borrowed, Overdue), **Needs Attention** table (overdue + due-soon loans with one-click Return), role-aware **Quick Actions**, **Recent Loan Activity**, **Recently Added Assets**, and **Equipment Utilization** percentage.
- **Password Management and Security Features:** Argon2id password hashing (`argon2`), authenticated `POST /api/auth/change-password` (verifies current password, increments `sessionVersion`, invalidates other active sessions, and regenerates the current session), `X-CSRF-Token` validation on state-changing requests, login rate limiting (`express-rate-limit`), and a one-time CLI administrator bootstrap script (`npm run bootstrap:admin`).

---

## Technology Stack and Architecture

### Technology Stack
- **Frontend:** React 19 (`react`, `react-dom`), Vite 6 (`vite`, `@vitejs/plugin-react`), Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`), Axios (`axios`), React Router v7 (`react-router-dom`), Lucide React (`lucide-react`).
- **Backend:** Node.js, Express.js (`express`), Mongoose (`mongoose`), `express-session`, `connect-mongo`, `argon2`, `express-rate-limit`, `cors`, `dotenv`.
- **Database:** MongoDB Atlas (replica-set cluster supporting multi-document ACID transactions and TTL session storage).
- **Testing:** Node.js built-in test runner (`node --test`).

### System Architecture

The React frontend communicates with the Express REST API over HTTPS using Axios configured with `withCredentials: true` and automatic `X-CSRF-Token` injection. Express validates session cookies against MongoDB (`sessions`), revalidates the user in `users`, enforces RBAC and request validators, and executes business logic in transactional service modules against MongoDB Atlas.

```mermaid
flowchart LR
  UI["React 19 + Vite Frontend<br/>(AuthContext, Axios, ProtectedRoute)"]
  API["Express 4 API<br/>(CORS, express-session, CSRF, Rate Limit)"]
  MW["Auth & RBAC Middleware<br/>(requireAuth, requireRole, Validators)"]
  SVC["Service Layer<br/>(authService, userService, assetService, memberService, loanService)"]
  DB[("MongoDB Atlas Replica Set<br/>users | assets | members | loans | sessions")]

  UI -- "HTTPS + Session Cookie + X-CSRF-Token" --> API
  API --> MW
  MW --> SVC
  SVC -- "Mongoose + ACID Transactions" --> DB
  API -- "Session Store (connect-mongo)" --> DB
```

### Repository Structure

```text
frigga-assetdesk/
├── client/
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/            # apiClient, authApi, usersApi, assetsApi, membersApi, loansApi
│       ├── components/     # Layout, ProtectedRoute, modals, ChangePasswordModal, Toast
│       ├── context/        # AuthContext
│       ├── pages/          # LoginPage, DashboardPage, AssetsPage, MembersPage, LoansPage, UsersPage
│       ├── utils/          # IST date formatting & overdue helpers
│       └── App.jsx
├── server/
│   ├── .env.example
│   ├── .env.test.example
│   ├── package.json
│   ├── server.js           # Entry point (loads .env, connects DB, starts Express)
│   ├── scripts/            # bootstrapAdmin.js (one-time admin CLI)
│   ├── src/
│   │   ├── app.js          # Express middleware, LazyMongoStore session, route mounting
│   │   ├── config/         # db.js (dev + isolated test DB guardrails), env.js
│   │   ├── controllers/    # auth, user, asset, member, loan controllers
│   │   ├── middleware/     # authMiddleware, csrfMiddleware, errorHandler, validateObjectId
│   │   ├── models/         # User, Asset, Member, Loan schemas
│   │   ├── routes/         # healthRoutes, authRoutes, userRoutes, assetRoutes, memberRoutes, loanRoutes
│   │   ├── services/       # Business logic & MongoDB transactions
│   │   ├── utils/          # dateUtils.js, passwordUtils.js
│   │   └── validators/     # Request body & query validators
│   └── tests/              # Unit, security, RBAC, concurrency, and API integration tests
├── docs/
│   ├── AssetDesk_Code0_Usage_Report.pdf
│   ├── AssetDesk_Project_Documentation.pdf
│   ├── CODE0_USAGE.md
│   └── screenshots/
├── .gitignore
└── README.md
```

---

## Installation and Execution

### Prerequisites
- **Node.js** v18+ (v20+ recommended)
- **npm**
- **MongoDB Atlas** or a local MongoDB replica set (required for Mongoose transactions)

### 1. Clone the Repository

```bash
git clone https://github.com/sanyamm27/frigga-assetdesk.git
cd frigga-assetdesk
```

### 2. Install Dependencies

```bash
npm --prefix server install
npm --prefix client install
```

### 3. Configure Environment Variables

Copy the example environment files and populate your own values (never commit `.env` or `.env.test` files):

- **Backend (`server/.env`)** — template in [server/.env.example](server/.env.example):
  ```env
  PORT=5000
  NODE_ENV=development
  MONGODB_URI=mongodb://localhost:27017/assetdesk
  CLIENT_URL=http://localhost:5173
  SESSION_SECRET=REPLACE_WITH_AT_LEAST_32_CHARACTER_RANDOM_SECRET
  BOOTSTRAP_ADMIN_NAME=AssetDesk Admin
  BOOTSTRAP_ADMIN_EMAIL=admin@example.com
  BOOTSTRAP_ADMIN_PASSWORD=REPLACE_WITH_STRONG_PASSWORD
  ```
  For cross-domain HTTPS deployments (e.g., separate Render frontend and backend domains), set `NODE_ENV=production`, `CROSS_SITE_COOKIES=true`, `SESSION_SECRET` (minimum 32 characters), and the exact `CLIENT_URL`.

- **Backend Tests (`server/.env.test`)** — template in [server/.env.test.example](server/.env.test.example):
  ```env
  ASSETDESK_TEST_ENV=true
  MONGODB_TEST_URI=mongodb://USERNAME:PASSWORD@HOST1:27017,HOST2:27017,HOST3:27017/assetdesk_test?replicaSet=REPLICA_SET_NAME&authSource=admin
  SESSION_SECRET=REPLACE_WITH_TEST_SESSION_SECRET_32_CHARS
  ```
  Integration tests fail closed unless `ASSETDESK_TEST_ENV=true` and `MONGODB_TEST_URI` points to a replica-set `assetdesk_test` database distinct from `MONGODB_URI`.

- **Frontend (`client/.env`)** — template in [client/.env.example](client/.env.example):
  ```env
  VITE_API_URL=http://localhost:5000/api
  ```

### 4. Bootstrap Initial Administrator

Run once from the repository root after configuring `BOOTSTRAP_ADMIN_*` in `server/.env`:

```bash
npm --prefix server run bootstrap:admin
```

### 5. Run the Application

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm --prefix server run dev

# Terminal 2 — Frontend App (http://localhost:5173)
npm --prefix client run dev
```

For production backend start:

```bash
npm --prefix server start
```

### 6. Run Backend Tests and Production Frontend Build

```bash
# Backend test suite (uses isolated assetdesk_test database)
npm --prefix server test

# Frontend production build
npm --prefix client run build
```

---

## Screenshots

Application screenshots are stored in [docs/screenshots/](docs/screenshots/):

| Screen | File |
|---|---|
| Login Page | [docs/screenshots/login.png](docs/screenshots/login.png) |
| Dashboard Overview | [docs/screenshots/dashboard.png](docs/screenshots/dashboard.png) |
| Assets Management | [docs/screenshots/assets.png](docs/screenshots/assets.png) |
| Members Management | [docs/screenshots/members.png](docs/screenshots/members.png) |
| Loans & Tracking | [docs/screenshots/loans.png](docs/screenshots/loans.png) |
| User Accounts (Admin) | [docs/screenshots/users.png](docs/screenshots/users.png) |

---

## Testing and Known Limitations

### Verified Results
- **Backend Automated Tests (`npm --prefix server test`):** **62/62 tests passed** across **16 suites** (0 failed, 0 cancelled, 0 skipped) against the isolated `assetdesk_test` replica-set database, covering authentication, RBAC, CSRF, rate limiting, bootstrap safety, IST date handling, asset/member/loan CRUD, and concurrency race safeguards.
- **Frontend Production Build (`npm --prefix client run build`):** **Passed** (`vite build` bundled 2352 modules cleanly).
- **Production API Health Check:** `GET /api/health` on the deployed backend was manually verified to return `status: ok` and `database: connected`.

### Known Limitations
- **Per-instance login rate limiter:** `express-rate-limit` uses its default in-memory store, which tracks attempts per server process rather than across horizontally scaled instances.
- **No self-service email password reset:** Authenticated users can change their own password (`POST /api/auth/change-password`), and admins can update user passwords (`PATCH /api/users/:id`), but there is no automated email forgot-password flow.
- **Session store serialization format:** `MongoStore` uses `stringify: false` so `change-password` can delete other sessions via `'session.userId'`; any legacy stringified session documents from prior configurations would be rejected via `sessionVersion` mismatch rather than deleted by the query.
- **Render free-tier cold starts:** Hosted Render services spin down after inactivity, which can introduce an initial startup delay on the first request.

---

## Code0 Usage Experience

AI-assisted development and review were structured around clear separation of responsibilities:
- **Code0:** Analysis, codebase investigation, concurrency/security auditing, and second-pass review assistance.
- **Antigravity:** Repository implementation, refactoring, test authoring, and documentation updates.
- **Developer:** Architectural decisions, independent code review, verification, and testing sign-off.

### Activity 1 — Codebase and Architecture Audit
- **How Code0 helped:** Reviewed the MERN project structure, authentication and session design, role-based authorization boundaries, asset/member management, loan workflows, and potential reliability or security concerns.
- **Independent verification:** Inspected the relevant source files (`server/src/app.js`, controllers, services, routes, models, and React pages) and checked each finding against actual application behaviour.
- **Outcome:** Identified and prioritized concrete areas for investigation and hardening, including test database isolation, concurrency edge cases, and session/RBAC enforcement.
- **Learning:** Learned how to use AI-assisted code review systematically to understand a full-stack codebase and triage architectural and security risks.

### Activity 2 — Concurrency and Data-Integrity Investigation
- **How Code0 helped:** Investigated race conditions involving concurrent loan issuance versus member deactivation, member updates, asset status updates, and asset deletion.
- **Independent verification:** Reviewed the service-layer transaction implementation (`loanService.js`, `memberService.js`, `assetService.js`) and executed backend integration tests covering overlapping concurrent HTTP requests and deterministic sequential ordering.
- **Outcome:** MongoDB replica-set transaction safeguards with atomic conditional updates and version-key coordination were implemented and verified through the backend test suite.
- **Learning:** Gained practical understanding of race conditions, MongoDB snapshot isolation, write conflicts, and protecting data integrity under concurrent operations.

### Activity 3 — Second-Pass Review and Verification
- **How Code0 helped:** Reviewed earlier findings, corrective implementations (including structured BSON session invalidation and `sessionVersion` checks), and potential regressions.
- **Independent verification:** Ran the complete backend test suite (`npm --prefix server test`), frontend production build (`npm --prefix client run build`), and manual checks of the deployed application and `/api/health` endpoint.
- **Outcome:** Final recorded verification showed **62/62 backend tests passing**, a successful frontend production build, and a healthy production API.
- **Learning:** Reinforced the importance of independent verification, regression testing, and validating every AI-generated suggestion against actual runtime and test evidence rather than assuming correctness.
