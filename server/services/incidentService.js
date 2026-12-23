const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, parseSort, escapeRegex } = require('../utils/pagination');
const { INCIDENT_TRANSITIONS, canTransition } = require('../utils/stateTransitions');
const { getAuthorizedProjectIds, ensureProjectAccess } = require('./projectService');
const { recordAudit } = require('./auditService');

const populateIncident = (query) =>
  query
    .populate('project', 'name key environment serviceTier')
    .populate('relatedDeployment', 'version environment status startedAt')
    .populate('assignedEngineer', 'fullName email role title')
    .populate('reportedBy', 'fullName email role')
    .populate('investigationNotes.author', 'fullName email role');

const listIncidents = async (query, user) => {
  const { page, limit, skip } = parsePagination(query, 10, 100);
  const sort = parseSort(
    query.sort,
    ['reportedAt', 'severity', 'status', 'title', 'resolutionTimeMinutes', 'createdAt'],
    '-reportedAt'
  );

  const authorizedProjectIds = await getAuthorizedProjectIds(user);
  const filter = { project: { $in: authorizedProjectIds } };

  if (query.project) {
    await ensureProjectAccess(query.project, user, false);
    filter.project = query.project;
  }
  if (query.severity) filter.severity = query.severity;
  if (query.status) {
    if (query.status === 'Active') {
      filter.status = { $nin: ['Resolved', 'Closed'] };
    } else {
      filter.status = query.status;
    }
  }
  if (query.assignedEngineer) filter.assignedEngineer = query.assignedEngineer;

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { resolutionNotes: regex }];
  }

  const [items, total] = await Promise.all([
    populateIncident(Incident.find(filter).sort(sort).skip(skip).limit(limit)).lean(),
    Incident.countDocuments(filter),
  ]);

  return { items, pagination: buildPaginationMeta(page, limit, total) };
};

const getIncidentById = async (id, user) => {
  const incident = await populateIncident(Incident.findById(id));
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }
  await ensureProjectAccess(incident.project._id, user, false);

  return {
    incident: incident.toJSON(),
    allowedTransitions: INCIDENT_TRANSITIONS[incident.status] || [],
  };
};

const createIncident = async (payload, user) => {
  const project = await ensureProjectAccess(payload.project, user, true);

  if (payload.relatedDeployment) {
    const dep = await Deployment.findById(payload.relatedDeployment);
    if (!dep) {
      throw new ApiError(404, 'Related deployment not found.');
    }
    if (dep.project.toString() !== project._id.toString()) {
      throw new ApiError(422, 'Related deployment does not belong to the selected project.');
    }
  }

  const incident = await Incident.create({
    title: payload.title,
    description: payload.description,
    severity: payload.severity,
    status: payload.status || 'Open',
    project: project._id,
    relatedDeployment: payload.relatedDeployment || null,
    assignedEngineer: payload.assignedEngineer || null,
    reportedBy: user._id,
    reportedAt: payload.reportedAt ? new Date(payload.reportedAt) : new Date(),
  });

  await recordAudit({
    user,
    action: 'INCIDENT_CREATED',
    entityType: 'Incident',
    entityId: incident._id,
    project: project._id,
    description: `Reported ${incident.severity} incident "${incident.title}" on ${project.key}.`,
    metadata: { severity: incident.severity },
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return populated.toJSON();
};

const updateIncident = async (id, payload, user) => {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }
  await ensureProjectAccess(incident.project, user, true);

  if (payload.relatedDeployment) {
    const dep = await Deployment.findById(payload.relatedDeployment);
    if (!dep) {
      throw new ApiError(404, 'Related deployment not found.');
    }
    if (dep.project.toString() !== incident.project.toString()) {
      throw new ApiError(422, 'Related deployment does not belong to the incident project.');
    }
  }

  const prevStatus = incident.status;
  if (payload.status && payload.status !== prevStatus) {
    if (!canTransition(INCIDENT_TRANSITIONS, prevStatus, payload.status)) {
      throw new ApiError(
        422,
        `Cannot transition incident from "${prevStatus}" to "${payload.status}".`
      );
    }
    incident.status = payload.status;
    if (['Resolved', 'Closed'].includes(payload.status) && !incident.resolvedAt) {
      incident.resolvedAt = new Date();
    } else if (!['Resolved', 'Closed'].includes(payload.status)) {
      incident.resolvedAt = null;
      incident.resolutionTimeMinutes = null;
    }
  }

  const fields = ['title', 'description', 'severity', 'resolutionNotes'];
  fields.forEach((f) => {
    if (payload[f] !== undefined) incident[f] = payload[f];
  });
  if (payload.relatedDeployment !== undefined) {
    incident.relatedDeployment = payload.relatedDeployment || null;
  }
  if (payload.assignedEngineer !== undefined) {
    incident.assignedEngineer = payload.assignedEngineer || null;
  }

  await incident.save();

  const isResolvedAction =
    prevStatus !== incident.status && ['Resolved', 'Closed'].includes(incident.status);

  await recordAudit({
    user,
    action: isResolvedAction ? 'INCIDENT_RESOLVED' : 'INCIDENT_UPDATED',
    entityType: 'Incident',
    entityId: incident._id,
    project: incident.project,
    description: isResolvedAction
      ? `Resolved incident "${incident.title}" (${incident.resolutionTimeMinutes ?? 0} min).`
      : `Updated incident "${incident.title}" (Severity: ${incident.severity}, Status: ${incident.status}).`,
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return populated.toJSON();
};

const addInvestigationNote = async (id, noteText, user) => {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }
  await ensureProjectAccess(incident.project, user, true);

  incident.investigationNotes.push({
    note: noteText.trim(),
    author: user._id,
    createdAt: new Date(),
  });

  if (incident.status === 'Open') {
    incident.status = 'Investigating';
  }

  await incident.save();

  await recordAudit({
    user,
    action: 'INCIDENT_NOTE_ADDED',
    entityType: 'Incident',
    entityId: incident._id,
    project: incident.project,
    description: `Added investigation note to incident "${incident.title}".`,
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return populated.toJSON();
};

const resolveIncident = async (id, resolutionNotes, user) => {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }
  await ensureProjectAccess(incident.project, user, true);

  incident.status = 'Resolved';
  incident.resolutionNotes = resolutionNotes.trim();
  incident.resolvedAt = new Date();
  await incident.save();

  await recordAudit({
    user,
    action: 'INCIDENT_RESOLVED',
    entityType: 'Incident',
    entityId: incident._id,
    project: incident.project,
    description: `Resolved incident "${incident.title}" in ${incident.resolutionTimeMinutes ?? 0} minutes.`,
    metadata: { resolutionTimeMinutes: incident.resolutionTimeMinutes },
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return populated.toJSON();
};

const deleteIncident = async (id, user) => {
  const incident = await Incident.findById(id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }
  await ensureProjectAccess(incident.project, user, true);

  await Incident.findByIdAndDelete(id);

  await recordAudit({
    user,
    action: 'INCIDENT_DELETED',
    entityType: 'Incident',
    entityId: id,
    project: incident.project,
    description: `Deleted incident "${incident.title}".`,
  });

  return { deletedId: id };
};

module.exports = {
  listIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  addInvestigationNote,
  resolveIncident,
  deleteIncident,
};
