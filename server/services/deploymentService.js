const Deployment = require('../models/Deployment');
const Release = require('../models/Release');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, parseSort, escapeRegex } = require('../utils/pagination');
const { DEPLOYMENT_TRANSITIONS, canTransition } = require('../utils/stateTransitions');
const { getAuthorizedProjectIds, ensureProjectAccess } = require('./projectService');
const { recordAudit } = require('./auditService');

const populateDeployment = (query) =>
  query
    .populate('project', 'name key environment serviceTier')
    .populate('release', 'title version status targetEnvironment')
    .populate('triggeredBy', 'fullName email role');

const syncReleaseFromProductionDeployment = async (deployment) => {
  if (deployment.environment !== 'Production') return;
  const release = await Release.findById(deployment.release);
  if (!release) return;

  if (deployment.status === 'Successful' && release.status !== 'Deployed') {
    release.status = 'Deployed';
    await release.save();
  } else if (deployment.status === 'Failed' && ['Approved', 'Deployed'].includes(release.status)) {
    release.status = 'Failed';
    await release.save();
  } else if (deployment.status === 'Rolled Back') {
    release.status = 'Rolled Back';
    await release.save();
  }
};

const listDeployments = async (query, user) => {
  const { page, limit, skip } = parsePagination(query, 10, 100);
  const sort = parseSort(
    query.sort,
    ['startedAt', 'completedAt', 'durationSeconds', 'environment', 'status', 'version', 'createdAt'],
    '-startedAt'
  );

  const authorizedProjectIds = await getAuthorizedProjectIds(user);
  const filter = { project: { $in: authorizedProjectIds } };

  if (query.project) {
    await ensureProjectAccess(query.project, user, false);
    filter.project = query.project;
  }
  if (query.release) filter.release = query.release;
  if (query.environment) filter.environment = query.environment;
  if (query.status) filter.status = query.status;

  if (query.startDate || query.endDate) {
    filter.startedAt = {};
    if (query.startDate) filter.startedAt.$gte = new Date(query.startDate);
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setHours(23, 59, 59, 999);
      filter.startedAt.$lte = end;
    }
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ version: regex }, { notes: regex }, { commitRef: regex }];
  }

  const [items, total] = await Promise.all([
    populateDeployment(Deployment.find(filter).sort(sort).skip(skip).limit(limit)).lean(),
    Deployment.countDocuments(filter),
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, total) };
};

const getDeploymentById = async (id, user) => {
  const deployment = await populateDeployment(Deployment.findById(id));
  if (!deployment) {
    throw new ApiError(404, 'Deployment record not found.');
  }
  await ensureProjectAccess(deployment.project._id, user, false);

  const relatedIncidents = await Incident.find({ relatedDeployment: deployment._id })
    .sort({ reportedAt: -1 })
    .populate('assignedEngineer', 'fullName email')
    .lean();

  return {
    deployment: deployment.toJSON(),
    relatedIncidents,
    allowedTransitions: DEPLOYMENT_TRANSITIONS[deployment.status] || [],
  };
};

const createDeployment = async (payload, user) => {
  const project = await ensureProjectAccess(payload.project, user, true);

  const release = await Release.findById(payload.release);
  if (!release) {
    throw new ApiError(404, 'Selected release not found.');
  }
  if (release.project.toString() !== project._id.toString()) {
    throw new ApiError(422, 'Selected release does not belong to the selected project.');
  }

  // Production deployments require Approved/Deployed/Failed release
  if (
    payload.environment === 'Production' &&
    !['Approved', 'Deployed', 'Failed', 'Rolled Back'].includes(release.status)
  ) {
    throw new ApiError(
      422,
      `Production deployment records require an approved release. Current release status: "${release.status}".`
    );
  }

  const status = payload.status || 'Pending';
  const startedAt = payload.startedAt ? new Date(payload.startedAt) : new Date();
  let completedAt = payload.completedAt ? new Date(payload.completedAt) : null;

  if (['Successful', 'Failed', 'Rolled Back'].includes(status) && !completedAt) {
    completedAt = new Date(Math.max(Date.now(), startedAt.getTime()));
  }

  if (completedAt && completedAt < startedAt) {
    throw new ApiError(422, 'Completion time cannot be earlier than start time.');
  }

  const deployment = await Deployment.create({
    project: project._id,
    release: release._id,
    version: release.version,
    environment: payload.environment,
    status,
    notes: payload.notes || '',
    commitRef: payload.commitRef || '',
    triggeredBy: user._id,
    startedAt,
    completedAt,
  });

  await syncReleaseFromProductionDeployment(deployment);

  await recordAudit({
    user,
    action: 'DEPLOYMENT_CREATED',
    entityType: 'Deployment',
    entityId: deployment._id,
    project: project._id,
    description: `Recorded ${deployment.environment} deployment for ${project.key} ${deployment.version} (Status: ${deployment.status}).`,
  });

  const populated = await populateDeployment(Deployment.findById(deployment._id));
  return populated.toJSON();
};

const updateDeploymentStatus = async (id, payload, user) => {
  const deployment = await Deployment.findById(id);
  if (!deployment) {
    throw new ApiError(404, 'Deployment record not found.');
  }
  await ensureProjectAccess(deployment.project, user, true);

  const previousStatus = deployment.status;
  const nextStatus = payload.status;

  if (!canTransition(DEPLOYMENT_TRANSITIONS, previousStatus, nextStatus)) {
    const allowed = DEPLOYMENT_TRANSITIONS[previousStatus] || [];
    throw new ApiError(
      422,
      `Invalid deployment status transition from "${previousStatus}" to "${nextStatus}".${
        allowed.length > 0 ? ` Allowed transitions: ${allowed.join(', ')}.` : ' This is a terminal state.'
      }`
    );
  }

  deployment.status = nextStatus;
  if (payload.notes !== undefined) {
    deployment.notes = payload.notes;
  }

  if (nextStatus === 'Pending') {
    deployment.completedAt = null;
    deployment.durationSeconds = null;
  } else if (nextStatus === 'In Progress') {
    if (!deployment.startedAt) deployment.startedAt = new Date();
    deployment.completedAt = null;
    deployment.durationSeconds = null;
  } else if (['Successful', 'Failed', 'Rolled Back'].includes(nextStatus)) {
    const completedAt = payload.completedAt ? new Date(payload.completedAt) : new Date();
    if (completedAt < deployment.startedAt) {
      throw new ApiError(422, 'Completion time cannot be earlier than start time.');
    }
    deployment.completedAt = completedAt;
  }

  await deployment.save();
  await syncReleaseFromProductionDeployment(deployment);

  await recordAudit({
    user,
    action: 'DEPLOYMENT_STATUS_CHANGED',
    entityType: 'Deployment',
    entityId: deployment._id,
    project: deployment.project,
    description: `Deployment ${deployment.version} (${deployment.environment}) changed from "${previousStatus}" to "${nextStatus}".`,
    metadata: { previousStatus, nextStatus, durationSeconds: deployment.durationSeconds },
  });

  const populated = await populateDeployment(Deployment.findById(deployment._id));
  return populated.toJSON();
};

const deleteDeployment = async (id, user) => {
  const deployment = await Deployment.findById(id);
  if (!deployment) {
    throw new ApiError(404, 'Deployment record not found.');
  }
  await ensureProjectAccess(deployment.project, user, true);

  await Incident.updateMany({ relatedDeployment: id }, { $set: { relatedDeployment: null } });
  await Deployment.findByIdAndDelete(id);

  await recordAudit({
    user,
    action: 'DEPLOYMENT_DELETED',
    entityType: 'Deployment',
    entityId: id,
    project: deployment.project,
    description: `Deleted deployment record ${deployment.version} (${deployment.environment}).`,
  });

  return { deletedId: id };
};

module.exports = {
  listDeployments,
  getDeploymentById,
  createDeployment,
  updateDeploymentStatus,
  deleteDeployment,
};
