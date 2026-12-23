# OpsPilot – Release Management & Incident Intelligence Platform

> **Software Developer Intern Technical Assessment – Frigga Cloud Labs**  
> Built with the **MERN Stack** (MongoDB, Express.js, React.js, Node.js)

[![Stack](https://img.shields.io/badge/Stack-MERN-224be8)]()
[![Backend Tests](https://img.shields.io/badge/Backend%20Tests-19%2F19%20Passed-10b981)]()
[![Frontend Tests](https://img.shields.io/badge/Frontend%20Tests-5%2F5%20Passed-10b981)]()
[![Build](https://img.shields.io/badge/Vite%20Build-Passing-10b981)]()

---

## 1. Project Name & Description

**Project Name:** OpsPilot  
**Full Title:** OpsPilot – Release Management & Incident Intelligence Platform

### Problem Statement

Software engineering teams frequently manage releases, deployments, environment readiness checks, approval sign-offs, production incidents, and audit trails across disconnected spreadsheets, issue trackers, and chat threads. This fragmentation reduces visibility into release progress, hides deployment risks, weakens accountability, slows incident investigation, and makes reliability metrics difficult to trust.

### Solution

OpsPilot centralizes the entire operational release lifecycle into a single role-aware, MongoDB-backed platform. Teams manage projects, plan versioned releases, verify mandatory readiness checklists, execute approval/rejection gates, record deployments across environments, investigate and resolve incidents, review immutable audit logs, and export analytics reports.

> **Important Scope Clarification:** OpsPilot is an **operational management and record-tracking platform**. Every record is entered by users and persisted in MongoDB. It does **not** perform live cloud deployments or connect to external infrastructure monitoring agents.

### Objectives

- Centralize software project, release, deployment, and incident records in MongoDB.
- Enforce release quality via a dynamic 6-point readiness checklist and gated approval workflow.
- Enforce valid lifecycle state transitions for releases, deployments, and incidents.
- Maintain accountability with automatic immutable audit logging and RBAC.
- Provide live MongoDB-aggregated KPIs, visual trends, and CSV report exports.

### Target Users

- **Software Developers** — track releases, readiness checks, and deployment notes.
- **DevOps / SRE Engineers** — log deployments, investigate incidents, and calculate resolution times.
- **Release Managers** — review 100%-ready releases and execute approval/rejection workflows.
- **Engineering Team Leads** — monitor velocity, success rates, MTTR, and operational audits.
- **Administrators** — manage user accounts, roles, and platform-wide governance.

---

## 2. Features

### Implemented & Verified

- **Authentication & User Management:** Registration (blocks self-registration as `Admin`), login, logout, JWT middleware, `bcryptjs` password hashing, `/me`, profile & password management, Admin user management console, and role-based access control (`Admin`, `Engineer`, `Viewer`) with project-level ownership isolation.
- **Operational Dashboard:** 6 live MongoDB-aggregated KPI cards (`Total Projects`, `Total Releases`, `Successful Deployments`, `Failed Deployments`, `Active Incidents`, `Deployment Success Rate`), 4 interactive Recharts visualizations, critical alerts banner, upcoming releases with readiness meters, recent deployments/incidents, and recent activity.
- **Project Management:** Full CRUD, unique project keys, environment & service tier tracking, owner + team member assignment, search, filter, sort, pagination, and rich Project Details page.
- **Release Management:** Full CRUD, SemVer validation, project/engineer assignment, 7 release statuses (`Draft`, `Planned`, `Ready for Approval`, `Approved`, `Deployed`, `Failed`, `Rolled Back`), and detailed release views.
- **Release Readiness Checklist & Approval Workflow:** 6 mandatory checks (`Code review completed`, `Automated tests passed`, `Security review completed`, `Database migration verified`, `Rollback plan documented`, `Deployment configuration verified`) with dynamic percentage calculation (e.g., `5/6 = 83.33%`), verification notes, automatic blocking of submission below `100%`, Admin/Owner approve & reject workflows with required rejection reason, and chronological approval history timeline.
- **Deployment Management:** Environment-scoped deployment records (`Development`, `Staging`, `Production`), Production approval gate, validated state-transition machine (`Pending -> In Progress -> Successful/Failed/Rolled Back`), automatic duration calculation, Production release status sync, search/filter/sort/pagination, and linked incident visibility.
- **Incident Management:** Report, triage, escalate severity (`Critical`, `High`, `Medium`, `Low`), assign engineers, link optional deployments, post investigation notes (auto-transitions `Open -> Investigating`), resolve with required resolution notes, highlight active Critical alerts, and auto-calculate resolution time.
- **Immutable Audit Logs:** Automatic logging of auth, CRUD, checklist, approval, deployment, incident, and deletion events with search/entity/date filters. Write/update/delete API calls against `/api/audit-logs` return `403 Forbidden`.
- **Reports & Analytics:** Date-range and project-scoped aggregations, Deployment & Release success rates, MTTR, environment reliability chart, and formula-safe **CSV export** for deployments, incidents, and releases.
- **Security & Validation:** Helmet headers, CORS allowlist, general & strict auth rate limiting, `express-validator` validation, ObjectId checking, ReDoS-safe search escaping, centralized error handler, and clean empty/loading/error UI states.

### Planned Future Enhancements (Not Yet Implemented)

- `HttpOnly` cookie sessions with server-side token revocation / refresh token rotation.
- Live CI/CD webhook ingestion (e.g., GitHub Actions) and WebSocket push notifications.
- Route-based `React.lazy()` code splitting and outbound Slack/email alerting.
- MongoDB Atlas replica-set transactions for atomic cascades + audit writes.

---

## 3. Technologies Used

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | React 18, Vite 6, JavaScript ES6+ | Modular SPA with fast dev server & optimized build |
| **Styling & Icons** | Tailwind CSS 3, Lucide React | Enterprise dark-navy sidebar + crisp light SaaS UI |
| **Routing & State** | React Router 6, React Context API | Protected/role-gated routes, auth & toast state |
| **HTTP & Charts** | Axios, Recharts | Centralized JWT API client & interactive data visualizations |
| **Backend** | Node.js, Express.js 4 | REST API with layered MVC-inspired architecture |
| **Database** | MongoDB, Mongoose 8 | Schema validation, indexing, population, aggregation pipelines |
| **Auth & Security** | JWT, bcryptjs, Helmet, CORS, express-rate-limit, express-validator | Password hashing, stateless auth, HTTP hardening, validation |
| **Testing** | Jest 29, Supertest 7, mongodb-memory-server, Vitest 2, React Testing Library | Isolated MongoDB API tests & frontend workflow tests |
| **Version Control** | Git & GitHub | Source control & submission hosting |
| **AI Dev Tools** | [Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0), Google Antigravity | AI-assisted development and engineering review workflow |

---

## 4. Application Architecture

OpsPilot separates concerns across a React SPA (`client/`), a layered Express API (`server/`), and 6 indexed MongoDB collections.

```mermaid
flowchart LR
    Client["React + Vite SPA\n(Tailwind, Context, Recharts)"] -->|"Axios + Bearer JWT"| API["Express.js REST API\n(Helmet, CORS, Rate Limit)"]
    API --> MW["Auth, RBAC & Validation\nMiddleware"]
    MW --> Ctrl["Controllers"]
    Ctrl --> Svc["Services\n(Business Rules & State Transitions)"]
    Svc --> Audit["Audit Service\n(Immutable Ledger)"]
    Svc --> ODM["Mongoose ODM"]
    ODM --> DB[("MongoDB\n6 Collections")]
```

### Folder Structure

```text
opspilot-release-management/
├── client/                     # React + Vite + Tailwind frontend
│   ├── src/
│   │   ├── components/         # Reusable common, domain, chart, and layout components
│   │   ├── context/            # AuthContext, ToastContext
│   │   ├── hooks/              # useDebounce
│   │   ├── layouts/            # AppLayout, AuthLayout
│   │   ├── pages/              # All 17 required pages + NotFoundPage
│   │   ├── routes/             # ProtectedRoute, RoleRoute
│   │   ├── services/           # Axios client & API wrappers
│   │   ├── utils/              # Constants, badge styles, formatters
│   │   └── tests/              # Vitest + React Testing Library suite
│   ├── vercel.json             # SPA rewrite config for Vercel
│   └── vite.config.js          # Dev proxy (/api -> localhost:5001) & Vitest config
├── server/                     # Node.js + Express + Mongoose backend
│   ├── config/                 # env.js, db.js
│   ├── models/                 # User, Project, Release, Deployment, Incident, AuditLog
│   ├── controllers/            # HTTP request/response handlers
│   ├── services/               # Core business logic & MongoDB aggregations
│   ├── routes/                 # Modular REST routers
│   ├── middleware/             # JWT auth, RBAC, rate limiters, validation, error & audit guards
│   ├── validators/             # express-validator schemas
│   ├── utils/                  # ApiError, ApiResponse, asyncHandler, pagination, CSV, transitions
│   ├── scripts/                # seed.js (dev-only) & devWithMemoryDb.js (optional local runner)
│   └── tests/                  # 7 Jest + Supertest suites (19 passing tests)
├── docs/                       # Complete project, architecture, API, DB, test & interview docs
├── screenshots/                # 20 real screenshots captured from the running app
├── .env.example                # Safe environment variable template
├── .gitignore
├── render.yaml                 # Render backend deployment blueprint
└── README.md
```

Detailed diagrams and specs:

- [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- [docs/TESTING.md](docs/TESTING.md)
- [docs/KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md)
- [docs/INTERVIEW_PREPARATION.md](docs/INTERVIEW_PREPARATION.md)

---

## 5. Setup & Installation

### 1. Prerequisites

- **Node.js** `v18+` (verified on `v25.2.1`) and **npm** `v9+`
- **MongoDB** (local Community Server, Docker container, or [MongoDB Atlas](https://www.mongodb.com/atlas) free cluster)
- **Git**

### 2. Clone Repository

```bash
git clone https://github.com/<your-username>/opspilot-release-management.git
cd opspilot-release-management
```

### 3. Install Dependencies

```bash
npm run install:all
```

*(Or install individually inside `server/` and `client/` with `npm install`.)*

### 4. Configure MongoDB

Choose any one option:

- **Option A – MongoDB Atlas (Recommended for demo/deployment):** Create a free M0 cluster and copy your `mongodb+srv://...` connection string.
- **Option B – Local MongoDB / Docker:** Start `mongod` locally on `mongodb://127.0.0.1:27017/opspilot`.
- **Option C – Quick local dev without installing `mongod`:** Use `node server/scripts/devWithMemoryDb.js` (uses `mongodb-memory-server` running real ephemeral MongoDB 7.0.24 seeded with fictional data).

### 5. Create Environment Variables

Copy `.env.example` into `server/.env` and `client/.env`:

```env
# server/.env
NODE_ENV=development
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/opspilot
JWT_SECRET=your_strong_random_secret_min_32_chars
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
SEED_DEFAULT_PASSWORD=YourLocalDevPassword123!
```

```env
# client/.env
VITE_API_BASE_URL=http://localhost:5001/api
```

> **Note:** Default backend port is **`5001`** to avoid macOS ControlCenter/AirPlay conflicts on port `5000`.

### 6. Seed Fictional Development Data *(Optional, Dev Only)*

```bash
npm run seed
```

*(Refuses to run automatically when `NODE_ENV=production`.)*

---

## 6. Running the Application

### Standard Development Mode (with local MongoDB or Atlas)

```bash
# Terminal 1 – Backend API (http://localhost:5001)
npm run dev:server

# Terminal 2 – Frontend App (http://localhost:5173)
npm run dev:client
```

### Ephemeral Dev Mode (no system MongoDB required)

```bash
# Terminal 1 – API + auto-seeded in-memory MongoDB 7.0.24
node server/scripts/devWithMemoryDb.js

# Terminal 2 – Frontend App
npm run dev:client
```

### Running Tests & Production Build

```bash
npm run test:server    # Jest + Supertest (isolated MongoDB) -> 7 suites, 19/19 passed
npm run test:client    # Vitest + React Testing Library -> 1 suite, 5/5 passed
npm run build:client   # Vite production build -> client/dist/
```

### Service URLs & Demo Usage

- **Frontend UI:** `http://localhost:5173`
- **Backend API:** `http://localhost:5001/api`
- **Health Check:** `http://localhost:5001/api/health`
- Register your own account on `/register` (`Engineer` or `Viewer`), or when using the dev seed script, sign in with the seeded fictional accounts (`admin@opspilot.dev`, `rohan@opspilot.dev`, `meera@opspilot.dev`, `viewer@opspilot.dev`) using your configured `SEED_DEFAULT_PASSWORD` (default dev fallback printed in terminal by `seed.js`).

---

## 7. Screenshots

All 20 screenshots below are **real captures** taken from the running OpsPilot application connected to a live seeded MongoDB instance (`1440×900`).

### Authentication & Validation

| Login | Registration | Validation & Error Handling |
| --- | --- | --- |
| ![Login](screenshots/01-login.png) | ![Registration](screenshots/02-registration.png) | ![Validation Errors](screenshots/20-validation-errors.png) |

### Dashboard

![OpsPilot Dashboard](screenshots/03-dashboard.png)

### Project Management

| Projects List | Project Details | Create Project Modal |
| --- | --- | --- |
| ![Projects](screenshots/04-projects.png) | ![Project Details](screenshots/05-project-details.png) | ![Project Creation](screenshots/17-project-creation.png) |

### Release Management, Readiness & Approvals

| Releases List | Create Release Modal |
| --- | --- |
| ![Releases](screenshots/06-releases.png) | ![Release Creation](screenshots/18-release-creation.png) |

| Release Readiness Overview | Release Approval Queue |
| --- | --- |
| ![Release Readiness](screenshots/07-release-readiness.png) | ![Release Approval](screenshots/08-release-approval.png) |

### Deployment Management

| Deployments History | Deployment Details & State Transitions |
| --- | --- |
| ![Deployments](screenshots/09-deployments.png) | ![Deployment Details](screenshots/10-deployment-details.png) |

### Incident Management

| Incidents Console | Incident Details | Resolve Incident Workflow |
| --- | --- | --- |
| ![Incidents](screenshots/11-incidents.png) | ![Incident Details](screenshots/12-incident-details.png) | ![Incident Resolution](screenshots/19-incident-resolution.png) |

### Governance, Analytics & Administration

| Audit Logs (Immutable Ledger) | Reports & Analytics (CSV Export) |
| --- | --- |
| ![Audit Logs](screenshots/13-audit-logs.png) | ![Analytics](screenshots/14-analytics.png) |

| User Profile | Admin User Management |
| --- | --- |
| ![Profile](screenshots/15-profile.png) | ![User Management](screenshots/16-user-management.png) |

---

## 8. AI Development Experience

OpsPilot was developed with assistance from **Google Antigravity** for initial implementation, debugging, testing, and documentation.

The **Code0 VS Code extension** was subsequently used for five focused engineering review activities to evaluate the implementation, identify potential edge cases, and improve confidence in the application's architecture and quality.

Code0 was used as an engineering review assistant across the following areas:

- React component logic, readiness calculations, and accessibility.
- Express REST API workflows, authorization, and validation.
- MongoDB schema design, indexes, and model-level calculations.
- Frontend testing infrastructure and debugging considerations.
- Backend test coverage and missing edge-case scenarios.

Code0 recommendations were reviewed critically rather than accepted automatically. The developer remained responsible for inspecting the relevant implementation, independently verifying findings, and deciding which recommendations were appropriate.

**Detailed activity log:** [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md)

---

## 9. Three to Five Code0 Activities

### Activity 1 – React Component Review

**Files reviewed:** `client/src/components/domain/index.jsx`

Used Code0 to review `ReadinessMeter` and `ReadinessSummaryBanner`, focusing on readiness percentage calculations, conditional rendering, missing data, edge cases, and accessibility.

**Outcome:** Identified potential improvements involving percentage boundaries, missing values, and ARIA accessibility attributes.

### Activity 2 – Express REST API Review

**Files reviewed:** `server/services/releaseService.js`, release controllers, routes, and validators.

Used Code0 to review release checklist updates, submission, approval and rejection workflows, authorization, validation, HTTP status codes, and audit logging.

**Outcome:** Identified potential edge cases involving release status changes, audit history, authorization, and error handling.

### Activity 3 – MongoDB Schema Review

**Files reviewed:** `server/models/Release.js`, `server/models/Deployment.js`

Used Code0 to review readiness calculations, checklist defaults, compound unique indexes, deployment duration calculations, and model validation.

**Outcome:** Identified potential concerns involving checklist consistency, date validation, and duration calculations during query-based updates.

### Activity 4 – Frontend Testing & Debugging Review

**Files reviewed:** `client/src/tests/setup.js`, `client/src/components/charts/DashboardCharts.jsx`, and related test configuration.

Used Code0 to review the testing environment, browser API mocks, localStorage polyfill, dashboard chart components, and existing frontend test coverage.

**Outcome:** Identified opportunities for additional chart rendering, empty-state, and integration tests.

### Activity 5 – Backend Test Quality Review

**Files reviewed:** `server/tests/releases.test.js`, `server/tests/security.test.js`, and related backend implementations.

Used Code0 to examine existing Jest and Supertest coverage and identify potentially missing release and deployment edge-case tests.

**Outcome:** Identified five scenarios for additional testing:

1. Unchecking a required checklist item after approval.
2. Rejecting a release without a required comment.
3. Unauthorized users attempting release modifications.
4. Duplicate release versions within the same project.
5. Invalid deployment state transitions.

**Note:** These activities involved Code0-assisted code reviews and recommendations. No Code0-generated code modifications or newly passing tests are claimed.

---

**OpsPilot – Release Management & Incident Intelligence Platform**  
*Built as part of the Frigga Cloud Labs Software Developer Intern Technical Assessment.*