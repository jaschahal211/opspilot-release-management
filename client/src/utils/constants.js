export const ENVIRONMENTS = ['Development', 'Staging', 'Production'];

export const PROJECT_STATUSES = ['Active', 'Maintenance', 'On Hold', 'Archived'];

export const SERVICE_TIERS = ['Tier 1 - Critical', 'Tier 2 - High', 'Tier 3 - Standard'];

export const RELEASE_STATUSES = [
  'Draft',
  'Planned',
  'Ready for Approval',
  'Approved',
  'Deployed',
  'Failed',
  'Rolled Back',
];

export const DEPLOYMENT_STATUSES = ['Pending', 'In Progress', 'Successful', 'Failed', 'Rolled Back'];

export const INCIDENT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];

export const INCIDENT_STATUSES = [
  'Open',
  'Investigating',
  'Identified',
  'Monitoring',
  'Resolved',
  'Closed',
];

export const USER_ROLES = ['Admin', 'Engineer', 'Viewer'];

export const AUDIT_ENTITY_TYPES = ['User', 'Project', 'Release', 'Deployment', 'Incident'];

export const CHECKLIST_DESCRIPTIONS = {
  codeReview: 'At least one peer engineer has approved the pull request and resolved all review comments.',
  automatedTests: 'Unit, integration, and regression test suites are green on the target release commit.',
  securityReview: 'Dependency scan, secrets check, and access-control review completed with no blockers.',
  databaseMigration: 'Schema migrations are backwards-compatible and dry-run verified on a staging snapshot.',
  rollbackPlan: 'Clear rollback procedure and recovery owners are documented in case of anomalies.',
  deploymentConfig: 'Environment variables, feature flags, CORS origins, and resource limits are verified.',
};

export const STATUS_BADGE_MAP = {
  // General & Projects
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Maintenance: 'bg-amber-50 text-amber-700 border-amber-200',
  'On Hold': 'bg-slate-100 text-slate-600 border-slate-200',
  Archived: 'bg-slate-100 text-slate-500 border-slate-200',

  // Environments
  Production: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Staging: 'bg-sky-50 text-sky-700 border-sky-200',
  Development: 'bg-slate-100 text-slate-700 border-slate-200',

  // Releases
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Planned: 'bg-blue-50 text-blue-700 border-blue-200',
  'Ready for Approval': 'bg-amber-50 text-amber-700 border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Deployed: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  'Rolled Back': 'bg-orange-50 text-orange-700 border-orange-200',

  // Deployments
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-sky-50 text-sky-700 border-sky-200',
  Successful: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // Incidents Severity
  Critical: 'bg-rose-100 text-rose-800 border-rose-300',
  High: 'bg-orange-50 text-orange-700 border-orange-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',

  // Incidents Status
  Open: 'bg-rose-50 text-rose-700 border-rose-200',
  Investigating: 'bg-amber-50 text-amber-700 border-amber-200',
  Identified: 'bg-blue-50 text-blue-700 border-blue-200',
  Monitoring: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',

  // Roles
  Admin: 'bg-violet-50 text-violet-700 border-violet-200',
  Engineer: 'bg-brand-50 text-brand-700 border-brand-200',
  Viewer: 'bg-slate-100 text-slate-600 border-slate-200',

  // Readiness
  Ready: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Not Started': 'bg-slate-100 text-slate-600 border-slate-200',
};
