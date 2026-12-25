# AssetDesk

An Office Equipment Lending and Tracking System built with the MERN stack (MongoDB, Express.js, React, Node.js) for the Frigga Cloud Labs technical assessment.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture & Project Structure](#architecture--project-structure)
- [Prerequisites](#prerequisites)
- [Installation & Environment Setup](#installation--environment-setup)
- [Running & Testing](#running--testing)
- [Database Models & Business Rules](#database-models--business-rules)
- [API Reference](#api-reference)

---

## Features

- **Dashboard:** Live KPI cards (Total Assets, Available Assets, Borrowed Assets, Overdue Loans), **Needs Attention** table combining overdue and due-soon loans (next 3 days in IST) with one-click Return, **Quick Actions** (Add Member, Add Asset, Issue Asset), **Recent Loan Activity**, **Recently Added Assets**, and **Equipment Utilization** (`Borrowed / (Available + Borrowed)`).
- **Asset Management:** Create, edit, and delete equipment; real-time search by name or asset tag; simultaneous Category and Status filters; **Current Holder** visibility derived from active loans.
- **Member Management:** Add and edit team members, search by name/email/employee ID, filter by department, and deactivate members (preserving loan history).
- **Loan Management:** Transactional equipment issue and return workflows, filter tabs (**All**, **Active**, **Returned**, **Overdue**), search by asset or member details, and IST (`Asia/Kolkata`) due-date handling.

---

## Tech Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Axios, React Router v7, Lucide React
- **Backend:** Node.js, Express.js, MongoDB, Mongoose, `dotenv`, `cors`
- **Testing:** Node.js built-in test runner (`node --test`)

---

## Architecture & Project Structure

The backend uses a layered architecture (`routes -> validators -> controllers -> services -> models`), with centralized error handling (`createError`, `notFound`, `errorHandler`) and IST date utilities (`server/src/utils/dateUtils.js`). The frontend uses a dedicated Axios service layer (`client/src/api/`) and modular UI components.

```text
frigga-assetdesk/
├── client/
│   ├── .env.example
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── api/            # Axios client & domain services (assetsApi, membersApi, loansApi)
│       ├── components/     # Layout, modals, StatCard, StatusBadge, ConfirmDialog, Toast
│       ├── pages/          # DashboardPage, AssetsPage, MembersPage, LoansPage
│       ├── utils/          # IST date formatting & overdue status helpers
│       └── App.jsx
├── server/
│   ├── .env.example
│   ├── package.json
│   ├── server.js           # Entry point (loads .env, connects DB, starts Express)
│   ├── src/
│   │   ├── app.js          # Express middleware & route mounting
│   │   ├── config/         # MongoDB Atlas / Mongoose connection (db.js)
│   │   ├── controllers/    # HTTP request/response handlers
│   │   ├── middleware/     # errorHandler, validateObjectId
│   │   ├── models/         # Asset, Member, Loan schemas
│   │   ├── routes/         # healthRoutes, assetRoutes, memberRoutes, loanRoutes
│   │   ├── services/       # Business logic & MongoDB transactions
│   │   ├── utils/          # IST date normalization & boundary helpers
│   │   └── validators/     # Request body & query validation
│   └── tests/              # Automated integration & unit tests
├── docs/
│   ├── CODE0_USAGE.md
│   └── screenshots/
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (v20+ recommended for `node --watch` and `node --test`)
- **npm**
- **MongoDB** (MongoDB Atlas cluster or local replica set supporting transactions)

---

## Installation & Environment Setup

### 1. Backend (`server/`)

```bash
cd server
npm install
cp .env.example .env
```

Configure `server/.env` (see [server/.env.example](server/.env.example)):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/assetdesk
CLIENT_URL=http://localhost:5173
```

### 2. Frontend (`client/`)

```bash
cd client
npm install
cp .env.example .env
```

Configure `client/.env` (see [client/.env.example](client/.env.example)):

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Running & Testing

### Development

Run backend and frontend in separate terminals:

```bash
# Terminal 1 – Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 – Frontend (http://localhost:5173)
cd client
npm run dev
```

### Production & Tests

```bash
# Backend production start
cd server && npm start

# Backend automated test suite (runs against MONGODB_URI)
cd server && npm test

# Frontend production build
cd client && npm run build
```

---

## Database Models & Business Rules

### Models
- **Asset (`Asset.js`):** `name` (required), `assetTag` (required, unique), `category` (required), `serialNumber`, `condition` (`Good` | `Fair` | `Poor`), `status` (`Available` | `Borrowed` | `Maintenance`), timestamps.
- **Member (`Member.js`):** `name` (required), `email` (required, unique, validated), `employeeId` (required, unique), `department` (required), `isActive` (default `true`), timestamps.
- **Loan (`Loan.js`):** `asset` (ObjectId -> Asset), `member` (ObjectId -> Member), `issueDate`, `dueDate` (required), `returnDate` (nullable), `status` (`ACTIVE` | `RETURNED`), `isOverdue` virtual, timestamps, and a partial unique index `{ asset: 1 }` where `status: 'ACTIVE'`.

### Key Business Rules
- **Transactional Issue & Return:** Issuing and returning loans run inside Mongoose `session.withTransaction(...)` with atomic `findOneAndUpdate` preconditions to prevent double-borrowing and double-returning under concurrent requests.
- **Loan History & Deactivation Safeguards:**
  - Assets with any loan history (`ACTIVE` or `RETURNED`) cannot be deleted (`409 Conflict`).
  - Borrowed assets cannot have their status manually changed away from `Borrowed` (`409 Conflict`).
  - Members holding `ACTIVE` loans cannot be deactivated via `PATCH /api/members/:id/deactivate` or `PUT /api/members/:id` (`isActive: false`) (`409 Conflict`).
  - Inactive members cannot borrow equipment (`400 Bad Request`).
- **IST (`Asia/Kolkata`) Date Handling:** Date-only `dueDate` values (`YYYY-MM-DD`) are normalized to `23:59:59.999+05:30`. A loan is overdue only when `status === 'ACTIVE'` and the current time is strictly past `dueDate`. `RETURNED` loans are never overdue.

---

## API Reference

All endpoints are prefixed with `/api`. Errors return `{ "success": false, "message": "..." }` with standard HTTP codes (`400`, `404`, `409`, `500`).

### Health
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns service status and live Mongoose connection state (`connected` / `disconnected`). |

### Assets (`/api/assets`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/assets` | Create a new asset (`name`, `assetTag`, `category` required). |
| `GET` | `/api/assets` | List all assets sorted by `createdAt` descending. |
| `GET` | `/api/assets/:id` | Get a single asset by MongoDB ID. |
| `PUT` | `/api/assets/:id` | Update asset details (guards conflicting `Borrowed` status changes). |
| `DELETE` | `/api/assets/:id` | Delete an asset (rejected with `409` if any loan history exists). |

### Members (`/api/members`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/members` | Create a new member (`name`, `email`, `employeeId`, `department` required). |
| `GET` | `/api/members` | List all members sorted by `createdAt` descending. |
| `GET` | `/api/members/:id` | Get a single member by MongoDB ID. |
| `PUT` | `/api/members/:id` | Update member details (blocks `isActive: false` if active loans exist). |
| `PATCH` | `/api/members/:id/deactivate` | Deactivate a member (rejected with `409` if active loans exist). |

### Loans (`/api/loans`)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/loans` | Issue an `Available` asset to an active member (`{ assetId, memberId, dueDate }`). |
| `PATCH` | `/api/loans/:id/return` | Return an `ACTIVE` loan and set the asset back to `Available`. |
| `GET` | `/api/loans` | List all loans (supports `?status=ACTIVE\|RETURNED`, `?page=1&limit=20`). |
| `GET` | `/api/loans/active` | List all currently `ACTIVE` loans with populated `asset` and `member`. |
| `GET` | `/api/loans/overdue` | List `ACTIVE` loans past their IST `dueDate`. |
| `GET` | `/api/loans/due-soon` | List `ACTIVE` loans due within `?days=3` IST calendar days (`1`–`7`, default `3`). |
| `GET` | `/api/loans/:id` | Get a single populated loan by MongoDB ID. |

**Sample `POST /api/loans` Request & Response (`201 Created`):**

```json
// Request
{
  "assetId": "676c00000000000000000001",
  "memberId": "676c00000000000000000002",
  "dueDate": "2026-12-30"
}
```

```json
// Response
{
  "success": true,
  "data": {
    "_id": "676c00000000000000000003",
    "asset": {
      "_id": "676c00000000000000000001",
      "name": "MacBook Pro 14",
      "assetTag": "LAP-001",
      "status": "Borrowed"
    },
    "member": {
      "_id": "676c00000000000000000002",
      "name": "Priya Nair",
      "email": "priya@company.com",
      "isActive": true
    },
    "dueDate": "2026-12-30T18:29:59.999Z",
    "returnDate": null,
    "status": "ACTIVE",
    "isOverdue": false
  }
}
```
