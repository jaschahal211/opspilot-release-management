# OpsPilot – REST API Documentation

**Base URL (development):** `http://localhost:5001/api`

All protected endpoints require header:
```
Authorization: Bearer <jwt_token>
```

Standard success response format:
```json
{
  "success": true,
  "message": "...",
  "data": { ... },
  "pagination": { "page": 1, "limit": 10, "total": 25, "totalPages": 3 }
}
```

Standard error response format:
```json
{
  "success": false,
  "message": "...",
  "errors": [{ "field": "key", "message": "..." }]
}
```

---

## Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Returns service status, MongoDB state (`connected`), uptime, and timestamp (`200` or `503`). |

## Authentication (`/api/auth`)
| Method | Endpoint | Auth | Body / Description | Possible Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Public (rate-limited) | `{ fullName, email, password, title?, role?: 'Engineer'\|'Viewer' }`. Self-registration as `Admin` is blocked. Returns `{ user, token }` (`201`). | `409` duplicate email, `422` validation |
| POST | `/api/auth/login` | Public (rate-limited) | `{ email, password }`. Returns `{ user, token }` (`200`). | `401` invalid credentials, `403` deactivated |
| POST | `/api/auth/logout` | Bearer | Stateless sign-out acknowledgement (`200`). | `401` |
| GET | `/api/auth/me` | Bearer | Returns `{ user }` without `passwordHash`. | `401` |
| PUT | `/api/auth/profile` | Bearer | `{ fullName?, title? }`. Updates own profile. | `401`, `422` |
| PUT | `/api/auth/password` | Bearer | `{ currentPassword, newPassword }`. Verifies current password and re-hashes. | `401`, `422` |

## Users (`/api/users`)
| Method | Endpoint | Auth / Role | Description | Possible Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/users/assignable` | Any authenticated | Minimal list (`_id, fullName, email, role, title`) for dropdown assignments. | `401` |
| GET | `/api/users` | Admin | Paginated user list with `search`, `role`, `isActive` filters. | `401`, `403` |
| PUT | `/api/users/:id` | Admin | `{ fullName?, title?, role?, isActive? }`. Blocks Admin self-demotion/deactivation. | `401`, `403`, `404`, `422` |
| DELETE | `/api/users/:id` | Admin | Deletes user if not self and owns zero projects. | `401`, `403`, `404`, `409`, `422` |

## Projects (`/api/projects`)
| Method | Endpoint | Auth / Role | Description | Possible Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/projects` | Any authenticated | Paginated list scoped by authorization. Query: `search`, `status`, `environment`, `serviceTier`, `sort`, `page`, `limit`. | `401` |
| GET | `/api/projects/:id` | Authorized | Full details + stats + recent releases, deployments, incidents. | `401`, `403`, `404`, `422` |
| POST | `/api/projects` | Admin, Engineer | `{ name, key, description?, environment?, status?, serviceTier?, repositoryUrl?, members? }`. Creator becomes owner. | `401`, `403`, `409`, `422` |
| PUT | `/api/projects/:id` | Admin, Member/Owner | Updates project fields. | `401`, `403`, `404`, `409`, `422` |
| DELETE | `/api/projects/:id` | Admin, Owner | Deletes project and cascades its releases, deployments, incidents. | `401`, `403`, `404`, `422` |

## Releases & Readiness (`/api/releases`)
| Method | Endpoint | Auth / Role | Description | Possible Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/releases` | Any authenticated | Paginated releases with computed `readiness`. Query: `search`, `project`, `status`, `targetEnvironment`, `assignedEngineer`, `readinessStatus`, `sort`, `page`, `limit`. | `401` |
| GET | `/api/releases/:id` | Authorized | Release document + computed `readiness` + linked deployments. | `401`, `403`, `404`, `422` |
| POST | `/api/releases` | Admin, Engineer | `{ title, project, version, targetEnvironment?, assignedEngineer?, releaseDate, releaseNotes?, status?: 'Draft'\|'Planned' }`. | `401`, `403`, `409`, `422` |
| PUT | `/api/releases/:id` | Admin, Authorized Eng. | Updates metadata or allowed status transitions (blocks direct jump to `Approved` or unready `Ready for Approval`). | `401`, `403`, `404`, `409`, `422` |
| PATCH | `/api/releases/:id/checklist` | Admin, Authorized Eng. | `{ items: [{ key, completed, notes? }] }`. Dynamically recalculates readiness; auto-demotes if unchecking breaks 100%. | `401`, `403`, `404`, `422` |
| POST | `/api/releases/:id/submit` | Admin, Authorized Eng. | `{ comment? }`. Moves release to `Ready for Approval` **only if 6/6 checks are complete**. | `401`, `403`, `404`, `422` |
| POST | `/api/releases/:id/approve` | Admin, Project Owner | `{ comment? }`. Approves release in `Ready for Approval` state and appends `approvalHistory`. | `401`, `403`, `404`, `422` |
| POST | `/api/releases/:id/reject` | Admin, Project Owner | `{ comment }` (required). Rejects release back to `Draft` and appends `approvalHistory`. | `401`, `403`, `404`, `422` |
| DELETE | `/api/releases/:id` | Admin, Authorized Eng. | Deletes release and its deployments. | `401`, `403`, `404` |

## Deployments (`/api/deployments`)
| Method | Endpoint | Auth / Role | Description | Possible Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/deployments` | Any authenticated | Paginated list. Query: `search`, `project`, `release`, `environment`, `status`, `startDate`, `endDate`, `sort`, `page`, `limit`. | `401` |
| GET | `/api/deployments/:id` | Authorized | Deployment details, `relatedIncidents`, and `allowedTransitions`. | `401`, `403`, `404`, `422` |
| POST | `/api/deployments` | Admin, Engineer | `{ project, release, environment, status?, commitRef?, notes?, startedAt?, completedAt? }`. Production requires approved release. | `401`, `403`, `404`, `422` |
| PATCH | `/api/deployments/:id/status` | Admin, Authorized Eng. | `{ status, notes?, completedAt? }`. Enforces state machine, calculates `durationSeconds`, and syncs Production release status. | `401`, `403`, `404`, `422` |
| DELETE | `/api/deployments/:id` | Admin, Authorized Eng. | Deletes deployment and unlinks related incidents. | `401`, `403`, `404` |

## Incidents (`/api/incidents`)
| Method | Endpoint | Auth / Role | Description | Possible Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/incidents` | Any authenticated | Paginated incidents. Query: `search`, `project`, `severity`, `status` (supports `Active`), `assignedEngineer`, `sort`, `page`, `limit`. | `401` |
| GET | `/api/incidents/:id` | Authorized | Incident details + `allowedTransitions`. | `401`, `403`, `404`, `422` |
| POST | `/api/incidents` | Admin, Engineer | `{ title, description, severity, project, relatedDeployment?, assignedEngineer?, reportedAt? }`. | `401`, `403`, `404`, `422` |
| PUT | `/api/incidents/:id` | Admin, Authorized Eng. | Updates title, description, severity, status, assignment, or resolution notes. | `401`, `403`, `404`, `422` |
| POST | `/api/incidents/:id/notes` | Admin, Authorized Eng. | `{ note }`. Appends investigation note (moves `Open` -> `Investigating`). | `401`, `403`, `404`, `422` |
| POST | `/api/incidents/:id/resolve` | Admin, Authorized Eng. | `{ resolutionNotes }`. Marks `Resolved`, sets `resolvedAt`, computes `resolutionTimeMinutes`. | `401`, `403`, `404`, `422` |
| DELETE | `/api/incidents/:id` | Admin, Authorized Eng. | Deletes incident record. | `401`, `403`, `404` |

## Dashboard, Analytics & Audit Logs
| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| GET | `/api/dashboard/summary` | Any authenticated | MongoDB-aggregated KPIs, 4 chart datasets, recent deployments/incidents, upcoming releases, critical alerts, recent activity. |
| GET | `/api/analytics/overview` | Any authenticated | Date-range (`startDate`, `endDate`) and `project` filtered reliability metrics and charts. |
| GET | `/api/analytics/export` | Any authenticated | Streams formula-safe CSV file. Query: `type=deployments\|incidents\|releases`, `project`, `startDate`, `endDate`. |
| GET | `/api/audit-logs` | Admin, Engineer | Paginated read-only audit ledger (`search`, `action`, `entityType`, `project`, `startDate`, `endDate`). |
| POST/PUT/PATCH/DELETE | `/api/audit-logs*` | Any | Blocked (`403 Forbidden`) — audit logs are immutable. |
