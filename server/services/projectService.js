const Project = require('../models/Project');
const Release = require('../models/Release');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const ApiError = require('../utils/ApiError');
const { parsePagination, buildPaginationMeta, parseSort, escapeRegex } = require('../utils/pagination');
const { recordAudit } = require('./auditService');

const isUserAuthorizedForProject = (project, user) => {
  if (!project || !user) return false;
  if (user.role === 'Admin') return true;
  if (user.role === 'Viewer') return true; // Read-only enforced at write methods / routes
  const ownerId = project.owner?._id ? project.owner._id.toString() : project.owner?.toString();
  if (ownerId === user._id.toString()) return true;
  const memberIds = (project.members || []).map((m) => (m?._id ? m._id.toString() : m.toString()));
  return memberIds.includes(user._id.toString());
};

const canUserManageProject = (project, user) => {
  if (!project || !user) return false;
  if (user.role === 'Admin') return true;
  if (user.role === 'Viewer') return false;
  const ownerId = project.owner?._id ? project.owner._id.toString() : project.owner?.toString();
  if (ownerId === user._id.toString()) return true;
  const memberIds = (project.members || []).map((m) => (m?._id ? m._id.toString() : m.toString()));
  return memberIds.includes(user._id.toString());
};

const isProjectOwnerOrAdmin = (project, user) => {
  if (!project || !user) return false;
  if (user.role === 'Admin') return true;
  const ownerId = project.owner?._id ? project.owner._id.toString() : project.owner?.toString();
  return ownerId === user._id.toString();
};

const getAuthorizedProjectIds = async (user) => {
  if (user.role === 'Admin' || user.role === 'Viewer') {
    const projects = await Project.find({}, '_id').lean();
    return projects.map((p) => p._id);
  }
  const projects = await Project.find(
    { $or: [{ owner: user._id }, { members: user._id }] },
    '_id'
  ).lean();
  return projects.map((p) => p._id);
};

const ensureProjectAccess = async (projectId, user, requireWrite = false) => {
  const project = await Project.findById(projectId).populate('owner', 'fullName email role title');
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }
  if (requireWrite) {
    if (!canUserManageProject(project, user)) {
      throw new ApiError(403, 'You are not authorized to modify this project.');
    }
  } else if (!isUserAuthorizedForProject(project, user)) {
    throw new ApiError(403, 'You are not authorized to access this project.');
  }
  return project;
};

const listProjects = async (query, user) => {
  const { page, limit, skip } = parsePagination(query, 10, 100);
  const sort = parseSort(
    query.sort,
    ['name', 'key', 'status', 'environment', 'createdAt', 'updatedAt'],
    '-createdAt'
  );

  const filter = {};
  if (user.role === 'Engineer') {
    filter.$or = [{ owner: user._id }, { members: user._id }];
  }

  if (query.status) filter.status = query.status;
  if (query.environment) filter.environment = query.environment;
  if (query.serviceTier) filter.serviceTier = query.serviceTier;

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    const searchCond = [{ name: regex }, { key: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
      delete filter.$or;
    } else {
      filter.$or = searchCond;
    }
  }

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('owner', 'fullName email role')
      .populate('members', 'fullName email role')
      .lean(),
    Project.countDocuments(filter),
  ]);

  const projectIds = projects.map((p) => p._id);
  const [releaseCounts, deploymentCounts, incidentCounts] = await Promise.all([
    Release.aggregate([
      { $match: { project: { $in: projectIds } } },
      { $group: { _id: '$project', count: { $sum: 1 } } },
    ]),
    Deployment.aggregate([
      { $match: { project: { $in: projectIds } } },
      { $group: { _id: '$project', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      {
        $match: {
          project: { $in: projectIds },
          status: { $nin: ['Resolved', 'Closed'] },
        },
      },
      { $group: { _id: '$project', count: { $sum: 1 } } },
    ]),
  ]);

  const toMap = (arr) => new Map(arr.map((i) => [i._id.toString(), i.count]));
  const rMap = toMap(releaseCounts);
  const dMap = toMap(deploymentCounts);
  const iMap = toMap(incidentCounts);

  const items = projects.map((p) => ({
    ...p,
    stats: {
      releases: rMap.get(p._id.toString()) || 0,
      deployments: dMap.get(p._id.toString()) || 0,
      activeIncidents: iMap.get(p._id.toString()) || 0,
    },
  }));

  return { items, pagination: buildPaginationMeta(page, limit, total) };
};

const getProjectById = async (id, user) => {
  const project = await Project.findById(id)
    .populate('owner', 'fullName email role title')
    .populate('members', 'fullName email role title');

  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }
  if (!isUserAuthorizedForProject(project, user)) {
    throw new ApiError(403, 'You are not authorized to view this project.');
  }

  const [releases, deployments, incidents] = await Promise.all([
    Release.find({ project: project._id })
      .sort({ releaseDate: -1 })
      .limit(10)
      .populate('assignedEngineer', 'fullName email'),
    Deployment.find({ project: project._id })
      .sort({ startedAt: -1 })
      .limit(10)
      .populate('triggeredBy', 'fullName email')
      .populate('release', 'title version'),
    Incident.find({ project: project._id })
      .sort({ reportedAt: -1 })
      .limit(10)
      .populate('assignedEngineer', 'fullName email'),
  ]);

  const [totalReleases, totalDeployments, successfulDeployments, activeIncidents] = await Promise.all([
    Release.countDocuments({ project: project._id }),
    Deployment.countDocuments({ project: project._id }),
    Deployment.countDocuments({ project: project._id, status: 'Successful' }),
    Incident.countDocuments({
      project: project._id,
      status: { $nin: ['Resolved', 'Closed'] },
    }),
  ]);

  return {
    project: project.toJSON(),
    stats: {
      totalReleases,
      totalDeployments,
      successfulDeployments,
      activeIncidents,
      deploymentSuccessRate:
        totalDeployments > 0 ? Number(((successfulDeployments / totalDeployments) * 100).toFixed(1)) : 0,
    },
    recentReleases: releases.map((r) => r.toJSON()),
    recentDeployments: deployments.map((d) => d.toJSON()),
    recentIncidents: incidents.map((i) => i.toJSON()),
  };
};

const createProject = async (payload, user) => {
  const key = payload.key.toUpperCase().trim();
  const existing = await Project.findOne({ key });
  if (existing) {
    throw new ApiError(409, `A project with key "${key}" already exists.`);
  }

  const memberSet = new Set((payload.members || []).map((id) => id.toString()));
  memberSet.add(user._id.toString());

  const project = await Project.create({
    name: payload.name,
    key,
    description: payload.description || '',
    environment: payload.environment || 'Staging',
    status: payload.status || 'Active',
    serviceTier: payload.serviceTier || 'Tier 2 - High',
    repositoryUrl: payload.repositoryUrl || '',
    owner: user._id,
    members: Array.from(memberSet),
  });

  const populated = await Project.findById(project._id)
    .populate('owner', 'fullName email role')
    .populate('members', 'fullName email role');

  await recordAudit({
    user,
    action: 'PROJECT_CREATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    description: `Created project "${project.name}" (${project.key}).`,
  });

  return populated.toJSON();
};

const updateProject = async (id, payload, user) => {
  const project = await ensureProjectAccess(id, user, true);

  if (payload.key && payload.key.toUpperCase().trim() !== project.key) {
    const dup = await Project.findOne({ key: payload.key.toUpperCase().trim(), _id: { $ne: id } });
    if (dup) {
      throw new ApiError(409, `A project with key "${payload.key.toUpperCase().trim()}" already exists.`);
    }
    project.key = payload.key.toUpperCase().trim();
  }

  const fields = ['name', 'description', 'environment', 'status', 'serviceTier', 'repositoryUrl'];
  fields.forEach((f) => {
    if (payload[f] !== undefined) project[f] = payload[f];
  });

  if (payload.members !== undefined) {
    const memberSet = new Set(payload.members.map((m) => m.toString()));
    memberSet.add(project.owner._id ? project.owner._id.toString() : project.owner.toString());
    project.members = Array.from(memberSet);
  }

  await project.save();

  const populated = await Project.findById(project._id)
    .populate('owner', 'fullName email role')
    .populate('members', 'fullName email role');

  await recordAudit({
    user,
    action: 'PROJECT_UPDATED',
    entityType: 'Project',
    entityId: project._id,
    project: project._id,
    description: `Updated project "${project.name}" (${project.key}).`,
  });

  return populated.toJSON();
};

const deleteProject = async (id, user) => {
  const project = await Project.findById(id);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }
  if (!isProjectOwnerOrAdmin(project, user)) {
    throw new ApiError(403, 'Only the project owner or an Admin can delete this project.');
  }

  await Promise.all([
    Release.deleteMany({ project: id }),
    Deployment.deleteMany({ project: id }),
    Incident.deleteMany({ project: id }),
  ]);
  await Project.findByIdAndDelete(id);

  await recordAudit({
    user,
    action: 'PROJECT_DELETED',
    entityType: 'Project',
    entityId: id,
    description: `Deleted project "${project.name}" (${project.key}) and its associated operational records.`,
  });

  return { deletedId: id };
};

module.exports = {
  isUserAuthorizedForProject,
  canUserManageProject,
  isProjectOwnerOrAdmin,
  getAuthorizedProjectIds,
  ensureProjectAccess,
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
};
