const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const User = require('../models/User');
const Project = require('../models/Project');
const Release = require('../models/Release');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const AuditLog = require('../models/AuditLog');

const daysAgo = (n, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d;
};

const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(14, 0, 0, 0);
  return d;
};

const makeChecklist = (completedKeys = [], verifierId = null, notesMap = {}) =>
  Release.DEFAULT_CHECKLIST_ITEMS.map((item) => {
    const completed = completedKeys.includes(item.key);
    return {
      key: item.key,
      label: item.label,
      completed,
      notes: notesMap[item.key] || (completed ? 'Verified in pre-release gate.' : ''),
      verifiedBy: completed ? verifierId : null,
      verifiedAt: completed ? daysAgo(2) : null,
    };
  });

const ALL_CHECKS = Release.DEFAULT_CHECKLIST_ITEMS.map((i) => i.key);

async function seedDatabase({ clearExisting = true } = {}) {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development seed script in production environment.');
  }

  const defaultPassword = process.env.SEED_DEFAULT_PASSWORD || 'OpsPilot123!';
  const passwordHash = await User.hashPassword(defaultPassword);

  if (clearExisting) {
    await Promise.all([
      AuditLog.deleteMany({}),
      Incident.deleteMany({}),
      Deployment.deleteMany({}),
      Release.deleteMany({}),
      Project.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  // 1. Fictional Users
  const users = await User.insertMany([
    {
      fullName: 'Ananya Verma',
      email: 'admin@opspilot.dev',
      passwordHash,
      role: 'Admin',
      title: 'VP of Release Engineering',
      isActive: true,
      lastLoginAt: daysAgo(0, 9),
    },
    {
      fullName: 'Rohan Kulkarni',
      email: 'rohan@opspilot.dev',
      passwordHash,
      role: 'Engineer',
      title: 'Senior DevOps Engineer',
      isActive: true,
      lastLoginAt: daysAgo(0, 8),
    },
    {
      fullName: 'Meera Nair',
      email: 'meera@opspilot.dev',
      passwordHash,
      role: 'Engineer',
      title: 'Backend Platform Engineer',
      isActive: true,
      lastLoginAt: daysAgo(1, 16),
    },
    {
      fullName: 'Kabir Sharma',
      email: 'kabir@opspilot.dev',
      passwordHash,
      role: 'Engineer',
      title: 'Site Reliability Engineer',
      isActive: true,
      lastLoginAt: daysAgo(1, 11),
    },
    {
      fullName: 'Priya Menon',
      email: 'viewer@opspilot.dev',
      passwordHash,
      role: 'Viewer',
      title: 'Engineering Program Manager',
      isActive: true,
      lastLoginAt: daysAgo(0, 10),
    },
  ]);

  const [admin, rohan, meera, kabir, viewer] = users;

  // 2. Fictional Projects
  const projects = await Project.insertMany([
    {
      name: 'Nimbus Auth Gateway',
      key: 'NAG',
      description:
        'Centralized OAuth2, JWT issuance, and SSO identity gateway serving all internal SaaS workspaces.',
      environment: 'Production',
      status: 'Active',
      serviceTier: 'Tier 1 - Critical',
      repositoryUrl: 'https://github.com/opspilot-demo/nimbus-auth-gateway',
      owner: admin._id,
      members: [admin._id, rohan._id, meera._id],
    },
    {
      name: 'Pulse Billing Engine',
      key: 'PBE',
      description:
        'Subscription lifecycle, metered usage aggregation, invoicing jobs, and payment webhook processor.',
      environment: 'Production',
      status: 'Active',
      serviceTier: 'Tier 1 - Critical',
      repositoryUrl: 'https://github.com/opspilot-demo/pulse-billing-engine',
      owner: rohan._id,
      members: [rohan._id, kabir._id, admin._id],
    },
    {
      name: 'Atlas Notification Hub',
      key: 'ANH',
      description:
        'Multi-channel transactional notification dispatcher handling email, Slack alerts, and webhook retries.',
      environment: 'Staging',
      status: 'Active',
      serviceTier: 'Tier 2 - High',
      repositoryUrl: 'https://github.com/opspilot-demo/atlas-notification-hub',
      owner: meera._id,
      members: [meera._id, rohan._id],
    },
    {
      name: 'Vector Analytics API',
      key: 'VAA',
      description:
        'Operational telemetry ingestion and aggregation API powering dashboard reports and CSV exports.',
      environment: 'Production',
      status: 'Active',
      serviceTier: 'Tier 2 - High',
      repositoryUrl: 'https://github.com/opspilot-demo/vector-analytics-api',
      owner: kabir._id,
      members: [kabir._id, meera._id, admin._id],
    },
    {
      name: 'Sentinel Config Store',
      key: 'SCS',
      description:
        'Versioned feature-flag and runtime environment configuration registry with change audit history.',
      environment: 'Staging',
      status: 'Maintenance',
      serviceTier: 'Tier 3 - Standard',
      repositoryUrl: 'https://github.com/opspilot-demo/sentinel-config-store',
      owner: rohan._id,
      members: [rohan._id],
    },
    {
      name: 'Orion Search Indexer',
      key: 'OSI',
      description:
        'Asynchronous full-text indexing worker for logs, operational records, and release archives.',
      environment: 'Development',
      status: 'On Hold',
      serviceTier: 'Tier 3 - Standard',
      repositoryUrl: 'https://github.com/opspilot-demo/orion-search-indexer',
      owner: meera._id,
      members: [meera._id, kabir._id],
    },
  ]);

  const [nag, pbe, anh, vaa, scs, osi] = projects;

  // 3. Fictional Releases (covering all statuses & readiness states)
  const releases = await Release.insertMany([
    {
      title: 'Refresh Token Rotation & Audit Hardening',
      project: nag._id,
      version: 'v2.4.0',
      targetEnvironment: 'Production',
      assignedEngineer: rohan._id,
      releaseDate: daysAgo(12),
      releaseNotes:
        'Added sliding-window refresh token rotation, stricter rate limits on /token, and structured audit events.',
      status: 'Deployed',
      checklist: makeChecklist(ALL_CHECKS, admin._id),
      approvedBy: admin._id,
      approvedAt: daysAgo(13),
      createdBy: rohan._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: rohan._id,
          comment: 'All security checks and regression tests passed.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(13, 9),
        },
        {
          action: 'Approved',
          by: admin._id,
          comment: 'Approved for off-peak production window.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(13, 14),
        },
      ],
    },
    {
      title: 'SAML 2.0 Metadata Auto-Sync',
      project: nag._id,
      version: 'v2.5.0',
      targetEnvironment: 'Production',
      assignedEngineer: meera._id,
      releaseDate: daysFromNow(3),
      releaseNotes:
        'Automates enterprise IdP certificate rotation and reduces manual SAML configuration drift.',
      status: 'Ready for Approval',
      checklist: makeChecklist(ALL_CHECKS, meera._id, {
        securityReview: 'Signed off by AppSec reviewer.',
        rollbackPlan: 'Feature flag toggle disables auto-sync within 30 seconds.',
      }),
      createdBy: meera._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: meera._id,
          comment: 'All 6 readiness checks verified. Ready for final release manager approval.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(0, 8),
        },
      ],
    },
    {
      title: 'Usage Metering Idempotency Fix',
      project: pbe._id,
      version: 'v3.1.2',
      targetEnvironment: 'Production',
      assignedEngineer: rohan._id,
      releaseDate: daysAgo(6),
      releaseNotes:
        'Introduces idempotency keys on billing webhook handlers to eliminate duplicate invoice events.',
      status: 'Deployed',
      checklist: makeChecklist(ALL_CHECKS, admin._id),
      approvedBy: admin._id,
      approvedAt: daysAgo(7),
      createdBy: rohan._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: rohan._id,
          comment: 'Staging load test verified zero duplicate ledger entries.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(7, 10),
        },
        {
          action: 'Approved',
          by: admin._id,
          comment: 'Approved for rollout.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(7, 12),
        },
      ],
    },
    {
      title: 'Annual Plan Proration Engine',
      project: pbe._id,
      version: 'v3.2.0',
      targetEnvironment: 'Production',
      assignedEngineer: kabir._id,
      releaseDate: daysFromNow(6),
      releaseNotes:
        'Supports mid-cycle seat upgrades and downgrades with exact daily proration breakdowns.',
      status: 'Planned',
      checklist: makeChecklist(
        ['codeReview', 'automatedTests', 'securityReview', 'databaseMigration', 'deploymentConfig'],
        kabir._id,
        {
          rollbackPlan: '',
          databaseMigration: 'Dry-run verified on staging snapshot (420k rows).',
        }
      ),
      createdBy: rohan._id,
      approvalHistory: [],
    },
    {
      title: 'Webhook Dead-Letter Retry Worker',
      project: anh._id,
      version: 'v1.8.0',
      targetEnvironment: 'Staging',
      assignedEngineer: meera._id,
      releaseDate: daysFromNow(2),
      releaseNotes:
        'Adds exponential backoff with jitter and dead-letter queue visibility for failed partner webhooks.',
      status: 'Approved',
      checklist: makeChecklist(ALL_CHECKS, meera._id),
      approvedBy: admin._id,
      approvedAt: daysAgo(1),
      createdBy: meera._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: meera._id,
          comment: 'Retry storm simulation passed cleanly.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(1, 9),
        },
        {
          action: 'Approved',
          by: admin._id,
          comment: 'Cleared for staging deployment verification.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(1, 15),
        },
      ],
    },
    {
      title: 'Batch Digest Template Revamp',
      project: anh._id,
      version: 'v1.9.0-rc.1',
      targetEnvironment: 'Staging',
      assignedEngineer: rohan._id,
      releaseDate: daysFromNow(10),
      releaseNotes: 'Consolidates daily alert digests with severity summaries and deep links.',
      status: 'Draft',
      checklist: makeChecklist(['codeReview', 'automatedTests'], rohan._id),
      createdBy: meera._id,
      approvalHistory: [],
    },
    {
      title: 'Columnar Aggregation Cache Layer',
      project: vaa._id,
      version: 'v4.0.1',
      targetEnvironment: 'Production',
      assignedEngineer: kabir._id,
      releaseDate: daysAgo(3),
      releaseNotes: 'Caches heavy 90-day reporting aggregations to reduce MongoDB read pressure.',
      status: 'Failed',
      checklist: makeChecklist(ALL_CHECKS, kabir._id),
      approvedBy: admin._id,
      approvedAt: daysAgo(4),
      createdBy: kabir._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: kabir._id,
          comment: 'Benchmark showed 3.8x query speedup.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(4, 11),
        },
        {
          action: 'Approved',
          by: admin._id,
          comment: 'Proceed with canary rollout.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(4, 13),
        },
      ],
    },
    {
      title: 'CSV Streaming Export Hotfix',
      project: vaa._id,
      version: 'v4.0.2',
      targetEnvironment: 'Production',
      assignedEngineer: kabir._id,
      releaseDate: daysFromNow(1),
      releaseNotes: 'Replaces buffered export with row streaming and adds formula-injection guards.',
      status: 'Ready for Approval',
      checklist: makeChecklist(ALL_CHECKS, kabir._id),
      createdBy: kabir._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: kabir._id,
          comment: 'Hotfix tested with 50k rows export without heap spike.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(0, 7),
        },
      ],
    },
    {
      title: 'Schema Version Pinning',
      project: scs._id,
      version: 'v1.3.0',
      targetEnvironment: 'Staging',
      assignedEngineer: rohan._id,
      releaseDate: daysAgo(18),
      releaseNotes: 'Pins runtime config documents to explicit schema versions to prevent regressions.',
      status: 'Rolled Back',
      checklist: makeChecklist(ALL_CHECKS, rohan._id),
      approvedBy: admin._id,
      approvedAt: daysAgo(19),
      createdBy: rohan._id,
      approvalHistory: [
        {
          action: 'Submitted',
          by: rohan._id,
          comment: 'Verified against existing client SDKs.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(19, 10),
        },
        {
          action: 'Approved',
          by: admin._id,
          comment: 'Approved.',
          readinessPercentageAtAction: 100,
          timestamp: daysAgo(19, 12),
        },
      ],
    },
    {
      title: 'Incremental Log Tokenizer',
      project: osi._id,
      version: 'v0.9.0',
      targetEnvironment: 'Development',
      assignedEngineer: meera._id,
      releaseDate: daysFromNow(14),
      releaseNotes: 'Prototype streaming tokenizer for structured JSON log records.',
      status: 'Draft',
      checklist: makeChecklist(['codeReview'], meera._id),
      createdBy: meera._id,
      approvalHistory: [],
    },
  ]);

  const [rNag24, rNag25, rPbe312, rPbe320, rAnh18, , rVaa401, rVaa402, rScs13] = releases;

  // 4. Fictional Deployments (spread over last 21 days for rich trend charts)
  const makeDep = (project, release, env, status, user, startDaysAgo, durationSec, commitRef, notes) => {
    const startedAt = daysAgo(startDaysAgo, 9 + (startDaysAgo % 7));
    const completedAt = ['Successful', 'Failed', 'Rolled Back'].includes(status)
      ? new Date(startedAt.getTime() + durationSec * 1000)
      : null;
    return {
      project: project._id,
      release: release._id,
      version: release.version,
      environment: env,
      status,
      triggeredBy: user._id,
      commitRef,
      notes,
      startedAt,
      completedAt,
      durationSeconds: completedAt ? durationSec : null,
    };
  };

  const deployments = await Deployment.insertMany([
    makeDep(nag, rNag24, 'Development', 'Successful', rohan, 20, 142, 'a4f91b2', 'Initial dev smoke verification passed.'),
    makeDep(nag, rNag24, 'Staging', 'Successful', rohan, 18, 215, 'b72c4d1', 'Staging integration test suite green.'),
    makeDep(pbe, rPbe312, 'Development', 'Successful', kabir, 17, 168, 'c81e0a3', 'Idempotency unit and integration checks passed.'),
    makeDep(scs, rScs13, 'Staging', 'Rolled Back', rohan, 16, 310, 'd92f7b4', 'Rolled back after legacy SDK rejected strict schema version header.'),
    makeDep(anh, rAnh18, 'Development', 'Successful', meera, 15, 129, 'e14b8c5', 'Queue worker deployed cleanly to dev cluster.'),
    makeDep(nag, rNag24, 'Production', 'Successful', admin, 12, 264, 'f23c9d6', 'Zero-downtime rollout completed across 3 regions.'),
    makeDep(pbe, rPbe312, 'Staging', 'Successful', rohan, 10, 240, '1a5d2e7', 'Load tested webhook replay at 1,200 req/min.'),
    makeDep(vaa, rVaa401, 'Development', 'Successful', kabir, 9, 185, '2b6e3f8', 'Cache warmup completed in 18s.'),
    makeDep(anh, rAnh18, 'Staging', 'Failed', meera, 8, 198, '3c7f4a9', 'Redis connection pool exhausted during retry burst test.'),
    makeDep(pbe, rPbe312, 'Production', 'Successful', rohan, 6, 289, '4d8a5b0', 'Production deployment verified; billing reconciliation matches 100%.'),
    makeDep(vaa, rVaa401, 'Staging', 'Successful', kabir, 5, 224, '5e9b6c1', 'Staging soak test completed over 6 hours.'),
    makeDep(anh, rAnh18, 'Staging', 'Successful', meera, 4, 211, '6f0c7d2', 'Pool size tuned; retry burst handled smoothly.'),
    makeDep(vaa, rVaa401, 'Production', 'Failed', kabir, 3, 412, '7a1d8e3', 'Memory spike triggered OOM kill on analytics worker pod.'),
    makeDep(nag, rNag25, 'Staging', 'Successful', meera, 2, 205, '8b2e9f4', 'Verified SAML metadata refresh against test IdP.'),
    makeDep(vaa, rVaa402, 'Staging', 'Successful', kabir, 1, 174, '9c3f0a5', 'Streaming CSV export passed 50k-row memory check.'),
    makeDep(pbe, rPbe320, 'Development', 'In Progress', rohan, 0, 0, '0d4a1b6', 'Running proration migration checks in dev environment.'),
  ]);

  const depVaaFail = deployments[12];
  const depAnhFail = deployments[8];
  const depScsRollback = deployments[3];
  const depNagProd = deployments[5];

  // 5. Fictional Incidents
  await Incident.insertMany([
    {
      title: 'Analytics worker OOM crash during 90-day report generation',
      description:
        'Following v4.0.1 production rollout, heap memory climbed past 2GB during concurrent 90-day exports causing container restarts.',
      severity: 'Critical',
      status: 'Investigating',
      project: vaa._id,
      relatedDeployment: depVaaFail._id,
      assignedEngineer: kabir._id,
      reportedBy: admin._id,
      reportedAt: daysAgo(3, 14),
      investigationNotes: [
        {
          note: 'Heap snapshot confirms full result arrays buffered in memory prior to CSV serialization.',
          author: kabir._id,
          createdAt: daysAgo(3, 15),
        },
        {
          note: 'Prepared hotfix v4.0.2 switching to cursor streaming; awaiting release approval.',
          author: kabir._id,
          createdAt: daysAgo(1, 11),
        },
      ],
    },
    {
      title: 'Elevated latency on SAML SSO callback endpoint',
      description:
        'P95 response times jumped from 180ms to 1,450ms for enterprise tenants authenticating via external IdP metadata lookups.',
      severity: 'High',
      status: 'Identified',
      project: nag._id,
      relatedDeployment: depNagProd._id,
      assignedEngineer: rohan._id,
      reportedBy: viewer._id,
      reportedAt: daysAgo(1, 9),
      investigationNotes: [
        {
          note: 'Identified missing HTTP keep-alive and short TTL cache on remote metadata fetch.',
          author: rohan._id,
          createdAt: daysAgo(1, 12),
        },
      ],
    },
    {
      title: 'Webhook retry queue backlog in Staging environment',
      description:
        'Dead-letter worker saturated the Redis connection pool during synthetic partner outage drills.',
      severity: 'Medium',
      status: 'Resolved',
      project: anh._id,
      relatedDeployment: depAnhFail._id,
      assignedEngineer: meera._id,
      reportedBy: meera._id,
      reportedAt: daysAgo(8, 13),
      resolvedAt: daysAgo(8, 16),
      resolutionTimeMinutes: 185,
      resolutionNotes:
        'Bounded worker concurrency to 16 and increased Redis pool limit. Re-ran retry storm test with zero dropped jobs.',
      investigationNotes: [
        {
          note: 'Observed 1,400 pending jobs and ECONNRESET errors from Redis proxy.',
          author: meera._id,
          createdAt: daysAgo(8, 14),
        },
      ],
    },
    {
      title: 'Config store header mismatch caused client SDK parse errors',
      description:
        'Legacy consumer services failed to parse strict schema-version headers introduced in v1.3.0.',
      severity: 'High',
      status: 'Closed',
      project: scs._id,
      relatedDeployment: depScsRollback._id,
      assignedEngineer: rohan._id,
      reportedBy: rohan._id,
      reportedAt: daysAgo(16, 11),
      resolvedAt: daysAgo(16, 12),
      resolutionTimeMinutes: 52,
      resolutionNotes:
        'Rolled back v1.3.0 on Staging and scheduled backwards-compatibility adapter for next milestone.',
      investigationNotes: [
        {
          note: 'Confirmed rollback restored 100% healthy SDK polling within 6 minutes.',
          author: rohan._id,
          createdAt: daysAgo(16, 12),
        },
      ],
    },
    {
      title: 'Delayed invoice PDF generation for European tax regions',
      description:
        'Intermittent timeout warnings reported while rendering multi-currency tax breakdown sections.',
      severity: 'Medium',
      status: 'Open',
      project: pbe._id,
      assignedEngineer: null,
      reportedBy: kabir._id,
      reportedAt: daysAgo(0, 8),
      investigationNotes: [],
    },
    {
      title: 'Minor tooltip clipping on mobile release readiness view',
      description:
        'Audit metadata popover overflows viewport width on screens smaller than 375px.',
      severity: 'Low',
      status: 'Resolved',
      project: vaa._id,
      assignedEngineer: meera._id,
      reportedBy: viewer._id,
      reportedAt: daysAgo(5, 10),
      resolvedAt: daysAgo(5, 11),
      resolutionTimeMinutes: 75,
      resolutionNotes: 'Adjusted container overflow rules and switched tooltip placement to responsive bottom.',
      investigationNotes: [],
    },
    {
      title: 'Intermittent DNS resolution timeout in dev search indexer',
      description:
        'Dev container occasionally fails to resolve internal broker hostname on cold boot.',
      severity: 'Low',
      status: 'Monitoring',
      project: osi._id,
      assignedEngineer: kabir._id,
      reportedBy: meera._id,
      reportedAt: daysAgo(4, 15),
      investigationNotes: [
        {
          note: 'Added startup health retry backoff; monitoring cold restarts over 48 hours.',
          author: kabir._id,
          createdAt: daysAgo(3, 10),
        },
      ],
    },
  ]);

  // 6. Seed Audit Logs
  await AuditLog.insertMany([
    {
      user: admin._id,
      userEmail: admin.email,
      action: 'PROJECT_CREATED',
      entityType: 'Project',
      entityId: nag._id.toString(),
      project: nag._id,
      description: 'Created project "Nimbus Auth Gateway" (NAG).',
      timestamp: daysAgo(25),
    },
    {
      user: rohan._id,
      userEmail: rohan.email,
      action: 'PROJECT_CREATED',
      entityType: 'Project',
      entityId: pbe._id.toString(),
      project: pbe._id,
      description: 'Created project "Pulse Billing Engine" (PBE).',
      timestamp: daysAgo(22),
    },
    {
      user: rohan._id,
      userEmail: rohan.email,
      action: 'RELEASE_CREATED',
      entityType: 'Release',
      entityId: rNag24._id.toString(),
      project: nag._id,
      description: 'Created release "Refresh Token Rotation & Audit Hardening" (v2.4.0) for NAG.',
      timestamp: daysAgo(15),
    },
    {
      user: admin._id,
      userEmail: admin.email,
      action: 'RELEASE_APPROVED',
      entityType: 'Release',
      entityId: rNag24._id.toString(),
      project: nag._id,
      description: 'Approved release "Refresh Token Rotation & Audit Hardening" (v2.4.0).',
      timestamp: daysAgo(13, 14),
    },
    {
      user: admin._id,
      userEmail: admin.email,
      action: 'DEPLOYMENT_STATUS_CHANGED',
      entityType: 'Deployment',
      entityId: depNagProd._id.toString(),
      project: nag._id,
      description: 'Deployment v2.4.0 (Production) changed from "In Progress" to "Successful".',
      timestamp: daysAgo(12, 12),
    },
    {
      user: meera._id,
      userEmail: meera.email,
      action: 'INCIDENT_RESOLVED',
      entityType: 'Incident',
      entityId: 'anh-inc-resolved',
      project: anh._id,
      description: 'Resolved incident "Webhook retry queue backlog in Staging environment" in 185 minutes.',
      timestamp: daysAgo(8, 16),
    },
    {
      user: kabir._id,
      userEmail: kabir.email,
      action: 'DEPLOYMENT_STATUS_CHANGED',
      entityType: 'Deployment',
      entityId: depVaaFail._id.toString(),
      project: vaa._id,
      description: 'Deployment v4.0.1 (Production) changed from "In Progress" to "Failed".',
      timestamp: daysAgo(3, 13),
    },
    {
      user: admin._id,
      userEmail: admin.email,
      action: 'INCIDENT_CREATED',
      entityType: 'Incident',
      entityId: 'vaa-inc-oom',
      project: vaa._id,
      description: 'Reported Critical incident "Analytics worker OOM crash during 90-day report generation" on VAA.',
      timestamp: daysAgo(3, 14),
    },
    {
      user: kabir._id,
      userEmail: kabir.email,
      action: 'RELEASE_SUBMITTED',
      entityType: 'Release',
      entityId: rVaa402._id.toString(),
      project: vaa._id,
      description: 'Submitted release "CSV Streaming Export Hotfix" (v4.0.2) for approval at 100% readiness.',
      timestamp: daysAgo(0, 7),
    },
    {
      user: meera._id,
      userEmail: meera.email,
      action: 'RELEASE_SUBMITTED',
      entityType: 'Release',
      entityId: rNag25._id.toString(),
      project: nag._id,
      description: 'Submitted release "SAML 2.0 Metadata Auto-Sync" (v2.5.0) for approval at 100% readiness.',
      timestamp: daysAgo(0, 8),
    },
  ]);

  console.log('[Seed] Successfully seeded fictional OpsPilot dataset:');
  console.log('  Users: 5 (Admin, 3 Engineers, Viewer)');
  console.log(`  Projects: ${projects.length}`);
  console.log(`  Releases: ${releases.length}`);
  console.log(`  Deployments: ${deployments.length}`);
  console.log('  Incidents: 7');
  console.log('  Audit Logs: 10');
  console.log(`  Demo login password (from SEED_DEFAULT_PASSWORD or default): ${defaultPassword}`);
  console.log('  Accounts: admin@opspilot.dev | rohan@opspilot.dev | meera@opspilot.dev | viewer@opspilot.dev');
}

if (require.main === module) {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/opspilot';
  mongoose
    .connect(uri)
    .then(async () => {
      await seedDatabase({ clearExisting: true });
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}

module.exports = { seedDatabase };
