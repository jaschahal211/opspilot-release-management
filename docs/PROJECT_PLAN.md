# OpsPilot – Project Plan

## 1. Problem Statement
Software engineering teams frequently manage releases, deployment records, readiness checks, approval workflows, production incidents, and operational audits across disconnected spreadsheets, chat threads, and issue trackers. This fragmentation reduces visibility into release progress, weakens accountability, increases deployment risk, delays incident investigation, and makes operational metrics hard to measure accurately.

## 2. Solution & Objectives
**OpsPilot – Release Management & Incident Intelligence Platform** centralizes operational release and incident records in a single MERN-stack application backed by MongoDB.

> **Scope Note:** OpsPilot is an operational *management and tracking* platform. It manages real user-entered records persisted in MongoDB; it does **not** perform automated cloud deployments or connect to live infrastructure monitoring agents.

### Primary Objectives
- Provide secure JWT authentication and role-based access control (Admin, Engineer, Viewer).
- Enable full project, release, deployment, and incident lifecycle management with MongoDB persistence.
- Enforce a 6-point release readiness checklist with dynamic percentage calculation and gated approval/rejection workflows.
- Validate deployment and incident state transitions and automatically compute duration and resolution time.
- Maintain an immutable audit trail of critical actions across the platform.
- Surface real-time MongoDB-aggregated KPIs, charts, date-filtered analytics, and CSV exports.

## 3. Functional Requirements
1. **Authentication & User Management:** Register, login, logout, current user (`/me`), profile update, password change, Admin user CRUD/role updates.
2. **Dashboard:** 6 dynamic KPI cards, 4 interactive Recharts visualizations, recent deployments, recent incidents, upcoming releases, critical alerts, recent activity.
3. **Project Management:** Full CRUD, unique project key, environment, status, owner & members, search, filter, sort, pagination.
4. **Release Management:** Full CRUD, project association, assigned engineer, semantic version, release date, release notes, 7 statuses.
5. **Release Readiness & Approvals:** 6 mandatory checks, dynamic readiness percentage (e.g., 5/6 = 83.33%), blocking approval submission below 100%, approve/reject workflow with comments & history.
6. **Deployment Management:** Create/view/update deployment records across Development, Staging, Production; validated status transitions; duration calculation; search/filter/sort/pagination.
7. **Incident Management:** Report/view/update/assign/resolve incidents, severity levels, investigation notes, linked project & deployment, resolution time calculation.
8. **Audit Logs:** Automatic logging of auth, CRUD, approval, status change, and deletion events; read-only protected UI with filters.
9. **Reports & Analytics:** Date-range and project filters, success rates, MTTR (average resolution time), trends, CSV export.

## 4. Non-Functional Requirements
- **Security:** Helmet headers, CORS allowlist, rate limiting (strict on auth routes), bcrypt password hashing, JWT verification, RBAC + ownership checks, input validation, sanitized errors, no secrets in Git.
- **Maintainability:** Modular MVC-inspired backend (`routes -> controllers -> services -> models`) and component-driven React frontend.
- **Performance:** Indexed MongoDB schemas, server-side pagination, lean aggregation pipelines.
- **Usability & Responsiveness:** Enterprise dark-navy sidebar + crisp light content theme, responsive across desktop, tablet, and mobile.
- **Reliability & Testability:** Automated backend integration tests (Jest + Supertest + isolated MongoDB) and frontend tests (Vitest + React Testing Library).

## 5. User Workflows
1. **Release Lifecycle:** Create Project -> Create Release (Draft/Planned) -> Complete 6 Readiness Checks -> Submit for Approval -> Admin/Owner Approves -> Record Deployment (Pending -> In Progress -> Successful/Failed/Rolled Back) -> Audit trail recorded.
2. **Incident Lifecycle:** Report Incident (Open, linked to Project/Deployment) -> Assign Engineer -> Add Investigation Notes (`Investigating` / `Identified` / `Monitoring`) -> Resolve with Resolution Notes (`Resolved` -> `Closed`) -> Resolution time auto-calculated.
3. **Analytics & Governance:** Inspect Dashboard KPIs -> Filter Reports by date range -> Export CSV -> Review immutable Audit Logs.

## 6. Implementation Phases
1. Planning & environment inspection.
2. Workspace initialization (Git, Express, Vite, React, Tailwind CSS, Mongoose).
3. Backend implementation (models, middleware, validators, services, controllers, routes, seed script).
4. Frontend implementation (layouts, reusable components, contexts, services, all 17 pages).
5. End-to-end integration and MongoDB seeding.
6. Automated testing (backend & frontend), manual verification, bug fixing.
7. Real screenshot capture from running application.
8. Documentation finalization and GitHub readiness check.

## 7. Risks & Mitigations
| Risk | Mitigation |
| --- | --- |
| Local MongoDB unavailable in runtime environment | Support `MONGODB_URI` for Atlas/local MongoDB and provide isolated in-memory MongoDB for tests (plus documented local setup via Docker/Atlas). |
| Privilege escalation via registration | Ignore any client-supplied `Admin` role on registration; allow only `Engineer` or `Viewer`. |
| Inconsistent state transitions | Centralize transition rules in `server/utils/stateTransitions.js` and reject invalid moves with HTTP `422`. |
| Accidental production seeding | Require explicit `npm run seed` and block execution when `NODE_ENV=production`. |
| Fabricated/stale metrics | Compute all KPIs, trends, and rates via MongoDB aggregation pipelines on each request. |
