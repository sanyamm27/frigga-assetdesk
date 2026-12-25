# AI / Code0 Usage Log

This document records how AI assistance was used during the development of **AssetDesk**.

## Task 1: Project Initialization
- Initialized the `client/`, `server/`, and `docs/` folder structure.
- Configured the Express backend with `dotenv`, `cors`, `express.json()`, `/api/health`, Mongoose connection setup, and centralized error handling.
- Configured the React + Vite frontend with Tailwind CSS, Axios, and React Router.

## Task 2: Backend Asset & Member Management
- Implemented `Asset` and `Member` Mongoose models, input validators, services, controllers, and REST routes (`/api/assets`, `/api/members`).
- Added automated integration tests in `server/tests/assetAndMember.test.js`.

## Task 3: Loan Management System
- Implemented the `Loan` model with dynamic `isOverdue` virtual and partial unique index (`status: 'ACTIVE'`).
- Added transactional issue/return logic (`POST /api/loans`, `PATCH /api/loans/:id/return`) and retrieval endpoints (`/api/loans`, `/api/loans/active`, `/api/loans/overdue`, `/api/loans/:id`), plus automated tests in `server/tests/loan.test.js`.

## Task 4: Complete React Frontend Development
- Built the SaaS-style React UI (`Layout`, `DashboardPage`, `AssetsPage`, `MembersPage`, `LoansPage`) with Axios service modules, modals, confirmation dialogs, toast notifications, and loading/empty/error states.

## Task 5: Audit, IST Date Fixes, Safeguards & Dashboard Upgrades
- Standardized IST (`Asia/Kolkata`) date normalization and overdue boundaries across `server/src/utils/dateUtils.js` and `client/src/utils/formatters.js` with tests in `server/tests/dateUtils.test.js`.
- Added business rule safeguards preventing asset deletion with loan history and member deactivation with active loans.
- Added `GET /api/loans/due-soon` and upgraded `DashboardPage.jsx` with **Needs Attention**, quick actions, and equipment utilization metrics.

## Task 6: Search, Filters & Current Holder Visibility
- Added **Current Holder** resolution from active loans and **Clear Filters** on `AssetsPage.jsx` and `LoansPage.jsx`, along with responsive desktop/mobile table layouts.
