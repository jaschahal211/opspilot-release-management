const Release = require('../models/Release');
const Deployment = require('../models/Deployment');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, parseSort, escapeRegex } = require('../utils/pagination');
const { RELEASE_TRANSITIONS, canTransition } = require('../utils/stateTransitions');
const {
  getAuthorizedProjectIds,
  ensureProjectAccess,
  isProjectOwnerOrAdmin,
} = require('./projectService');
const { recordAudit } = require('./auditService');

const populateReleaseQuery = (query) =>
  query
    .populate('project', 'name key environment owner serviceTier')
    .populate('assignedEngineer', 'fullName email role title')
    .populate('approvedBy', 'fullName email role')
    .populate('createdBy', 'fullName email role')
    .populate('checklist.verifiedBy', 'fullName email')
    .populate('approvalHistory.by', 'fullName email role');

const listReleases = async (query, user) => {
  const { page, limit, skip } = parsePagination(query, 10, 100);
  const sort = parseSort(
    query.sort,
    ['title', 'version', 'status', 'releaseDate', 'createdAt', 'updatedAt'],
    '-releaseDate'
  );

  const authorizedProjectIds = await getAuthorizedProjectIds(user);
  const filter = { project: { $in: authorizedProjectIds } };

  if (query.project) {
    await ensureProjectAccess(query.project, user, false);
    filter.project = query.project;
  }
  if (query.status) filter.status = query.status;
  if (query.targetEnvironment) filter.targetEnvironment = query.targetEnvironment;
  if (query.assignedEngineer) filter.assignedEngineer = query.assignedEngineer;

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: regex }, { version: regex }, { releaseNotes: regex }];
  }

  const [docs, total] = await Promise.all([
    populateReleaseQuery(Release.find(filter).sort(sort).skip(skip).limit(limit)),
    Release.countDocuments(filter),
  ]);

  let items = docs.map((d) => d.toJSON());

  if (query.readinessStatus) {
    items = items.filter((r) => r.readiness.readinessStatus === query.readinessStatus);
  }

  return { items, pagination: buildPaginationMeta(page, limit, total) };
};

const getReleaseById = async (id, user) => {
  const release = await populateReleaseQuery(Release.findById(id));
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  await ensureProjectAccess(release.project._id, user, false);

  const deployments = await Deployment.find({ release: release._id })
    .sort({ startedAt: -1 })
    .populate('triggeredBy', 'fullName email')
    .lean();

  return {
    release: release.toJSON(),
    deployments,
  };
};

const createRelease = async (payload, user) => {
  const project = await ensureProjectAccess(payload.project, user, true);

  const duplicate = await Release.findOne({ project: project._id, version: payload.version.trim() });
  if (duplicate) {
    throw new ApiError(
      409,
      `Version "${payload.version.trim()}" already exists for project ${project.key}.`
    );
  }

  const release = await Release.create({
    title: payload.title,
    project: project._id,
    version: payload.version.trim(),
    targetEnvironment: payload.targetEnvironment || 'Production',
    assignedEngineer: payload.assignedEngineer || user._id,
    releaseDate: payload.releaseDate,
    releaseNotes: payload.releaseNotes || '',
    status: payload.status || 'Planned',
    checklist: Release.buildDefaultChecklist(),
    createdBy: user._id,
  });

  await recordAudit({
    user,
    action: 'RELEASE_CREATED',
    entityType: 'Release',
    entityId: release._id,
    project: project._id,
    description: `Created release "${release.title}" (${release.version}) for ${project.key}.`,
  });

  const populated = await populateReleaseQuery(Release.findById(release._id));
  return populated.toJSON();
};

const updateRelease = async (id, payload, user) => {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  await ensureProjectAccess(release.project, user, true);

  if (payload.version && payload.version.trim() !== release.version) {
    const dup = await Release.findOne({
      project: release.project,
      version: payload.version.trim(),
      _id: { $ne: release._id },
    });
    if (dup) {
      throw new ApiError(409, `Version "${payload.version.trim()}" already exists for this project.`);
    }
    release.version = payload.version.trim();
  }

  if (payload.status && payload.status !== release.status) {
    if (!canTransition(RELEASE_TRANSITIONS, release.status, payload.status)) {
      throw new ApiError(
        422,
        `Cannot transition release from "${release.status}" to "${payload.status}".`
      );
    }
    if (payload.status === 'Ready for Approval') {
      const readiness = Release.computeReadiness(release.checklist);
      if (!readiness.isReadyForApproval) {
        throw new ApiError(
          422,
          'Cannot submit release for approval until all 6 readiness checks are completed.',
          readiness.missingRequirements.map((label) => ({ field: 'checklist', message: `Missing: ${label}` }))
        );
      }
    }
    if (payload.status === 'Approved') {
      throw new ApiError(422, 'Use the dedicated approval endpoint to approve a release.');
    }
    release.status = payload.status;
  }

  const fields = ['title', 'targetEnvironment', 'releaseDate', 'releaseNotes'];
  fields.forEach((f) => {
    if (payload[f] !== undefined) release[f] = payload[f];
  });
  if (payload.assignedEngineer !== undefined) {
    release.assignedEngineer = payload.assignedEngineer || null;
  }

  await release.save();

  await recordAudit({
    user,
    action: 'RELEASE_UPDATED',
    entityType: 'Release',
    entityId: release._id,
    project: release.project,
    description: `Updated release "${release.title}" (${release.version}).`,
  });

  const populated = await populateReleaseQuery(Release.findById(release._id));
  return populated.toJSON();
};

const updateChecklist = async (id, items, user) => {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  await ensureProjectAccess(release.project, user, true);

  if (['Deployed', 'Rolled Back'].includes(release.status)) {
    throw new ApiError(422, `Checklist cannot be modified when release status is "${release.status}".`);
  }

  const currentMap = new Map(release.checklist.map((c) => [c.key, c]));

  items.forEach((incoming) => {
    const existing = currentMap.get(incoming.key);
    if (!existing) return;

    const wasCompleted = existing.completed;
    existing.completed = Boolean(incoming.completed);
    if (incoming.notes !== undefined) {
      existing.notes = incoming.notes;
    }

    if (existing.completed && !wasCompleted) {
      existing.verifiedBy = user._id;
      existing.verifiedAt = new Date();
    } else if (!existing.completed) {
      existing.verifiedBy = null;
      existing.verifiedAt = null;
    }
  });

  const readiness = Release.computeReadiness(release.checklist);

  // If a previously submitted/approved release loses a mandatory check, move it back to Planned
  if (!readiness.isReadyForApproval && ['Ready for Approval', 'Approved'].includes(release.status)) {
    release.status = 'Planned';
    release.approvedBy = null;
    release.approvedAt = null;
    release.approvalHistory.push({
      action: 'Returned to Draft',
      by: user._id,
      comment: `Automatically returned to Planned because readiness dropped to ${readiness.readinessPercentage}%.`,
      readinessPercentageAtAction: readiness.readinessPercentage,
      timestamp: new Date(),
    });
  }

  release.markModified('checklist');
  await release.save();

  await recordAudit({
    user,
    action: 'RELEASE_CHECKLIST_UPDATED',
    entityType: 'Release',
    entityId: release._id,
    project: release.project,
    description: `Updated readiness checklist for release ${release.version} (${readiness.completedCount}/${readiness.totalCount} = ${readiness.readinessPercentage}%).`,
    metadata: {
      completedCount: readiness.completedCount,
      readinessPercentage: readiness.readinessPercentage,
    },
  });

  const populated = await populateReleaseQuery(Release.findById(release._id));
  return populated.toJSON();
};

const submitForApproval = async (id, comment, user) => {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  await ensureProjectAccess(release.project, user, true);

  if (!['Draft', 'Planned', 'Failed'].includes(release.status)) {
    throw new ApiError(
      422,
      `Release in "${release.status}" status cannot be submitted for approval.`
    );
  }

  const readiness = Release.computeReadiness(release.checklist);
  if (!readiness.isReadyForApproval) {
    throw new ApiError(
      422,
      `Release readiness is ${readiness.readinessPercentage}% (${readiness.completedCount}/${readiness.totalCount}). Complete all mandatory checks before submitting for approval.`,
      readiness.missingRequirements.map((label) => ({ field: 'checklist', message: `Pending: ${label}` }))
    );
  }

  release.status = 'Ready for Approval';
  release.approvalHistory.push({
    action: 'Submitted',
    by: user._id,
    comment: comment || 'All mandatory readiness checks verified and submitted for approval.',
    readinessPercentageAtAction: readiness.readinessPercentage,
    timestamp: new Date(),
  });
  await release.save();

  await recordAudit({
    user,
    action: 'RELEASE_SUBMITTED',
    entityType: 'Release',
    entityId: release._id,
    project: release.project,
    description: `Submitted release "${release.title}" (${release.version}) for approval at ${readiness.readinessPercentage}% readiness.`,
  });

  const populated = await populateReleaseQuery(Release.findById(release._id));
  return populated.toJSON();
};

const approveRelease = async (id, comment, user) => {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  const project = await ensureProjectAccess(release.project, user, false);

  if (!isProjectOwnerOrAdmin(project, user)) {
    throw new ApiError(
      403,
      'Only an Admin or the project owner is authorized to approve releases.'
    );
  }

  if (release.status !== 'Ready for Approval') {
    throw new ApiError(
      422,
      `Only releases in "Ready for Approval" status can be approved. Current status: "${release.status}".`
    );
  }

  const readiness = Release.computeReadiness(release.checklist);
  if (!readiness.isReadyForApproval) {
    throw new ApiError(
      422,
      'Cannot approve release because not all mandatory readiness checks are complete.',
      readiness.missingRequirements.map((label) => ({ field: 'checklist', message: `Pending: ${label}` }))
    );
  }

  release.status = 'Approved';
  release.approvedBy = user._id;
  release.approvedAt = new Date();
  release.approvalHistory.push({
    action: 'Approved',
    by: user._id,
    comment: comment || 'Approved for deployment.',
    readinessPercentageAtAction: readiness.readinessPercentage,
    timestamp: new Date(),
  });
  await release.save();

  await recordAudit({
    user,
    action: 'RELEASE_APPROVED',
    entityType: 'Release',
    entityId: release._id,
    project: release.project,
    description: `Approved release "${release.title}" (${release.version}).`,
    metadata: { comment: comment || '' },
  });

  const populated = await populateReleaseQuery(Release.findById(release._id));
  return populated.toJSON();
};

const rejectRelease = async (id, comment, user) => {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  const project = await ensureProjectAccess(release.project, user, false);

  if (!isProjectOwnerOrAdmin(project, user)) {
    throw new ApiError(
      403,
      'Only an Admin or the project owner is authorized to reject releases.'
    );
  }

  if (release.status !== 'Ready for Approval') {
    throw new ApiError(
      422,
      `Only releases in "Ready for Approval" status can be rejected. Current status: "${release.status}".`
    );
  }

  const readiness = Release.computeReadiness(release.checklist);

  release.status = 'Draft';
  release.approvedBy = null;
  release.approvedAt = null;
  release.approvalHistory.push({
    action: 'Rejected',
    by: user._id,
    comment,
    readinessPercentageAtAction: readiness.readinessPercentage,
    timestamp: new Date(),
  });
  await release.save();

  await recordAudit({
    user,
    action: 'RELEASE_REJECTED',
    entityType: 'Release',
    entityId: release._id,
    project: release.project,
    description: `Rejected release "${release.title}" (${release.version}): ${comment}`,
    metadata: { comment },
  });

  const populated = await populateReleaseQuery(Release.findById(release._id));
  return populated.toJSON();
};

const deleteRelease = async (id, user) => {
  const release = await Release.findById(id);
  if (!release) {
    throw new ApiError(404, 'Release not found.');
  }
  await ensureProjectAccess(release.project, user, true);

  await Deployment.deleteMany({ release: release._id });
  await Release.findByIdAndDelete(id);

  await recordAudit({
    user,
    action: 'RELEASE_DELETED',
    entityType: 'Release',
    entityId: id,
    project: release.project,
    description: `Deleted release "${release.title}" (${release.version}).`,
  });

  return { deletedId: id };
};

module.exports = {
  listReleases,
  getReleaseById,
  createRelease,
  updateRelease,
  updateChecklist,
  submitForApproval,
  approveRelease,
  rejectRelease,
  deleteRelease,
};
