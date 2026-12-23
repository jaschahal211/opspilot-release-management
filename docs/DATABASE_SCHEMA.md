# OpsPilot – Database Schema Documentation

OpsPilot uses **MongoDB** with **Mongoose 8** across **6 collections**: `users`, `projects`, `releases`, `deployments`, `incidents`, and `auditlogs`.

## Entity-Relationship Diagram
```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER }o--o{ PROJECT : members
    USER ||--o{ RELEASE : "assigned / approves / creates"
    PROJECT ||--o{ RELEASE : contains
    PROJECT ||--o{ DEPLOYMENT : tracks
    RELEASE ||--o{ DEPLOYMENT : deploys
    USER ||--o{ DEPLOYMENT : triggers
    PROJECT ||--o{ INCIDENT : affects
    DEPLOYMENT ||--o{ INCIDENT : "linked optional"
    USER ||--o{ INCIDENT : "reports / assigned"
    USER ||--o{ AUDITLOG : performs
    PROJECT ||--o{ AUDITLOG : "scoped optional"
```

## 1. User (`server/models/User.js`)
| Field | Type | Required / Default | Validation / Notes |
| --- | --- | --- | --- |
| `fullName` | String | Required | Trim, 2–80 chars |
| `email` | String | Required, Unique | Lowercase, trimmed, email regex, indexed |
| `passwordHash` | String | Required | `select: false`, stripped in `toJSON`/`toObject`, bcrypt (10 salt rounds) |
| `role` | String (enum) | Default `'Engineer'` | `['Admin', 'Engineer', 'Viewer']`, indexed |
| `title` | String | Default `'Software Engineer'` | Max 80 chars |
| `isActive` | Boolean | Default `true` | Indexed; deactivated users rejected at auth middleware |
| `lastLoginAt` | Date | Default `null` | Updated on successful login |
| `createdAt`, `updatedAt` | Date | Auto | Mongoose timestamps |

## 2. Project (`server/models/Project.js`)
| Field | Type | Required / Default | Validation / Notes |
| --- | --- | --- | --- |
| `name` | String | Required | 2–100 chars |
| `key` | String | Required, Unique | Uppercase, regex `^[A-Z][A-Z0-9-]{1,14}$`, indexed |
| `description` | String | Default `''` | Max 1000 chars |
| `environment` | String (enum) | Default `'Staging'` | `['Development', 'Staging', 'Production']`, indexed |
| `status` | String (enum) | Default `'Active'` | `['Active', 'Maintenance', 'On Hold', 'Archived']`, indexed |
| `serviceTier` | String (enum) | Default `'Tier 2 - High'` | `Tier 1 - Critical`, `Tier 2 - High`, `Tier 3 - Standard` |
| `repositoryUrl` | String | Default `''` | Optional valid http(s) URL validated by express-validator |
| `owner` | ObjectId -> User | Required | Indexed |
| `members` | [ObjectId -> User] | Default `[]` | Indexed; owner always included |

**Indexes:** `{ name: 'text', key: 'text', description: 'text' }`, `{ owner: 1, status: 1 }`, `{ members: 1 }`.

## 3. Release (`server/models/Release.js`)
| Field | Type | Required / Default | Validation / Notes |
| --- | --- | --- | --- |
| `title` | String | Required | 2–120 chars |
| `project` | ObjectId -> Project | Required | Indexed |
| `version` | String | Required | SemVer regex (`^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$`) |
| `targetEnvironment` | String (enum) | Default `'Production'` | `Development`, `Staging`, `Production` |
| `assignedEngineer` | ObjectId -> User | Default `null` | Indexed |
| `releaseDate` | Date | Required | Indexed |
| `releaseNotes` | String | Default `''` | Max 3000 chars |
| `status` | String (enum) | Default `'Draft'` | `Draft`, `Planned`, `Ready for Approval`, `Approved`, `Deployed`, `Failed`, `Rolled Back` |
| `checklist` | [ChecklistItem] | 6 default items | Keys: `codeReview`, `automatedTests`, `securityReview`, `databaseMigration`, `rollbackPlan`, `deploymentConfig` |
| `approvalHistory` | [ApprovalEntry] | Default `[]` | Stores `action`, `by`, `comment`, `readinessPercentageAtAction`, `timestamp` |
| `approvedBy` | ObjectId -> User | Default `null` | Set on approval |
| `approvedAt` | Date | Default `null` | Set on approval |
| `createdBy` | ObjectId -> User | Required | Creator user ref |

**Computed in `toJSON()`:** `readiness = { completedCount, pendingCount, totalCount: 6, readinessPercentage, readinessStatus, missingRequirements, isReadyForApproval }`.

**Indexes:** Unique compound `{ project: 1, version: 1 }`, `{ status: 1, releaseDate: 1 }`, text index on `title`, `version`, `releaseNotes`.

## 4. Deployment (`server/models/Deployment.js`)
| Field | Type | Required / Default | Validation / Notes |
| --- | --- | --- | --- |
| `project` | ObjectId -> Project | Required | Indexed |
| `release` | ObjectId -> Release | Required | Indexed |
| `version` | String | Required | Copied from Release |
| `environment` | String (enum) | Required | `Development`, `Staging`, `Production` |
| `status` | String (enum) | Default `'Pending'` | `Pending`, `In Progress`, `Successful`, `Failed`, `Rolled Back` |
| `notes` | String | Default `''` | Max 2000 chars |
| `commitRef` | String | Default `''` | Max 64 chars |
| `triggeredBy` | ObjectId -> User | Required | Indexed |
| `startedAt` | Date | Default `Date.now` | Indexed |
| `completedAt` | Date | Default `null` | Auto-set on terminal/completed states |
| `durationSeconds` | Number | Default `null` | Auto-calculated by pre-save hook (`completedAt - startedAt`) |

**Indexes:** `{ project: 1, environment: 1, createdAt: -1 }`, `{ status: 1, startedAt: -1 }`.

## 5. Incident (`server/models/Incident.js`)
| Field | Type | Required / Default | Validation / Notes |
| --- | --- | --- | --- |
| `title` | String | Required | 3–150 chars |
| `description` | String | Required | Max 3000 chars |
| `severity` | String (enum) | Default `'Medium'` | `Critical`, `High`, `Medium`, `Low` |
| `status` | String (enum) | Default `'Open'` | `Open`, `Investigating`, `Identified`, `Monitoring`, `Resolved`, `Closed` |
| `project` | ObjectId -> Project | Required | Indexed |
| `relatedDeployment` | ObjectId -> Deployment | Default `null` | Optional link, validated to match project |
| `assignedEngineer` | ObjectId -> User | Default `null` | Indexed |
| `reportedBy` | ObjectId -> User | Required | Creator user ref |
| `reportedAt` | Date | Default `Date.now` | Indexed |
| `investigationNotes` | [{ note, author, createdAt }] | Default `[]` | Embedded timeline updates |
| `resolutionNotes` | String | Default `''` | Max 2000 chars |
| `resolvedAt` | Date | Default `null` | Set on `Resolved`/`Closed` |
| `resolutionTimeMinutes` | Number | Default `null` | Auto-calculated by pre-save hook |

**Indexes:** Text index on `title`, `description`, `resolutionNotes`; `{ severity: 1, status: 1, reportedAt: -1 }`.

## 6. AuditLog (`server/models/AuditLog.js`)
| Field | Type | Required / Default | Notes |
| --- | --- | --- | --- |
| `user` | ObjectId -> User | Default `null` | Actor reference |
| `userEmail` | String | Default `'system'` | Preserved even if user is later removed |
| `action` | String (enum) | Required | e.g., `USER_REGISTERED`, `PROJECT_CREATED`, `RELEASE_APPROVED`, `DEPLOYMENT_STATUS_CHANGED`, `INCIDENT_RESOLVED` |
| `entityType` | String (enum) | Required | `User`, `Project`, `Release`, `Deployment`, `Incident` |
| `entityId` | String | Required | Target document ID |
| `project` | ObjectId -> Project | Default `null` | Used for Engineer scoping |
| `description` | String | Required | Human-readable event summary |
| `metadata` | Mixed | Default `{}` | Supplemental context |
| `timestamp` | Date | Default `Date.now` | Indexed descending |

**Immutability:** `POST`, `PUT`, `PATCH`, `DELETE` endpoints on `/api/audit-logs` are explicitly blocked with HTTP `403 Forbidden`.
