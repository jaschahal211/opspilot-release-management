# OpsPilot – System Architecture

## 1. System Overview
OpsPilot follows a classic three-tier **MERN** architecture:
- **Presentation Tier (`client/`):** React 18 SPA built with Vite, Tailwind CSS, React Router v6, Axios, Recharts, and React Context API.
- **Application / API Tier (`server/`):** Node.js + Express REST API structured in modular MVC-inspired layers (`routes -> middleware -> validators -> controllers -> services -> models`).
- **Data Tier (MongoDB):** Document database accessed through Mongoose 8 with strict schemas, indexes, unique constraints, population, and aggregation pipelines.

```mermaid
flowchart LR
    User["Engineering User\n(Browser / Mobile)"] -->|"HTTPS / JSON"| React["React + Vite Frontend\n(Tailwind, Context, Recharts)"]
    React -->|"Axios + Bearer JWT"| Express["Express.js REST API\n(Helmet, CORS, Rate Limit)"]
    Express --> AuthMW["JWT Auth & RBAC\nMiddleware"]
    AuthMW --> Validators["express-validator\nRequest Validation"]
    Validators --> Controllers["Controllers\n(HTTP Layer)"]
    Controllers --> Services["Services\n(Business Logic & State Rules)"]
    Services --> Audit["Audit Service\n(Immutable Ledger)"]
    Services --> Mongoose["Mongoose ODM"]
    Mongoose --> MongoDB[("MongoDB\n(6 Collections)")]
```

## 2. Frontend Architecture
```
client/src/
├── components/
│   ├── common/          # StatusBadge, PageHeader, StatCard, SearchInput, Pagination, Modal, ConfirmDialog, LoadingSpinner, ErrorAlert, EmptyState
│   ├── domain/          # ReadinessMeter, ReadinessSummaryBanner, ApprovalHistoryTimeline
│   ├── charts/          # Recharts wrappers (DeploymentTrend, DeploymentStatusPie, IncidentSeverityBar, ReleaseStatusBar, EnvironmentBar)
│   └── layout/          # Sidebar, Navbar (with live Critical Alerts dropdown)
├── context/             # AuthContext (JWT session, role helpers), ToastContext
├── hooks/               # useDebounce
├── layouts/             # AppLayout (dark navy sidebar + light workspace), AuthLayout
├── pages/               # 17 functional pages + NotFoundPage
├── routes/              # ProtectedRoute, RoleRoute
├── services/            # Centralized Axios instance + typed endpoint wrappers
└── utils/               # constants.js, formatters.js
```

### API Communication Flow
- `client/src/services/api.js` creates a shared Axios instance configured with `VITE_API_BASE_URL` (defaulting to `/api`, proxied in Vite dev to `http://localhost:5001`).
- Request interceptor attaches `Authorization: Bearer <token>` from `localStorage`.
- Response interceptor listens for `401` responses (excluding `/auth/login`), clears expired sessions, and dispatches `opspilot:unauthorized` so `AuthContext` redirects cleanly to `/login`.

## 3. Backend Architecture
```
server/
├── config/              # env.js (validated env vars), db.js (Mongoose connect/disconnect)
├── models/              # User, Project, Release, Deployment, Incident, AuditLog
├── middleware/          # auth.js, validate.js, rateLimiter.js, errorHandler.js, auditGuard.js
├── validators/          # express-validator chains per domain
├── controllers/         # Thin HTTP handlers using asyncHandler & sendSuccess
├── services/            # Core business logic, authorization checks, MongoDB aggregations
├── routes/              # Express routers mounted under /api
├── utils/               # ApiError, ApiResponse, asyncHandler, pagination, stateTransitions, csv
├── scripts/             # seed.js (dev-only), devWithMemoryDb.js (optional local dev runner)
└── tests/               # Jest + Supertest integration suite (isolated MongoDB)
```

### Separation of Concerns
- **Routes:** Declare paths, HTTP verbs, RBAC roles, and validator chains.
- **Controllers:** Parse `req.params`, `req.query`, `req.body`, invoke service functions, and send standardized responses.
- **Services:** Enforce resource ownership, validate state transitions, compute dynamic readiness/metrics, perform Mongoose queries/aggregations, and write audit records.
- **Models:** Define schema types, constraints, enums, indexes, pre-save duration/resolution hooks, and JSON sanitization transforms.

## 4. Authentication & Authorization Flow
```mermaid
sequenceDiagram
    participant C as React Client
    participant A as Express Auth Route
    participant DB as MongoDB (User)
    participant P as Protected Route

    C->>A: POST /api/auth/login (email, password)
    A->>DB: Find user with +passwordHash
    DB-->>A: User doc
    A->>A: bcrypt.compare(password, passwordHash)
    A-->>C: 200 OK { user (no hash), token (JWT) }
    C->>P: GET /api/projects (Authorization: Bearer JWT)
    P->>P: jwt.verify(token, JWT_SECRET)
    P->>DB: Load active User by sub
    P->>P: authorize(role) + project ownership check
    P-->>C: 200 OK / 401 / 403
```

## 5. Release Readiness & Approval State Flow
```mermaid
flowchart LR
    Draft --> Planned
    Planned --> Check["Complete 6/6\nReadiness Checks"]
    Check -->|"100% Required\n(422 if < 100%)"| Ready["Ready for Approval"]
    Ready -->|"Admin / Project Owner"| Approved
    Ready -->|"Reject + Reason"| Draft
    Approved -->|"Production Deployment\nSuccessful"| Deployed
    Approved -->|"Deployment Failed"| Failed
    Deployed -->|"Rollback"| RolledBack["Rolled Back"]
```
