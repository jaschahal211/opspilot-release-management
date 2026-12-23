const mongoose = require('mongoose');
const Release = require('../models/Release');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const { getAuthorizedProjectIds, ensureProjectAccess } = require('./projectService');
const { toCsv } = require('../utils/csv');
const ApiError = require('../utils/ApiError');

const buildDateFilter = (field, startDate, endDate) => {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) range.$gte = new Date(startDate);
  if (endDate) {
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    range.$lte = end;
  }
  return { [field]: range };
};

const getScopedProjectIds = async (query, user) => {
  if (query.project) {
    const project = await ensureProjectAccess(query.project, user, false);
    return [new mongoose.Types.ObjectId(project._id)];
  }
  return getAuthorizedProjectIds(user);
};

const getAnalyticsOverview = async (query, user) => {
  const projectIds = await getScopedProjectIds(query, user);
  const depFilter = {
    project: { $in: projectIds },
    ...buildDateFilter('startedAt', query.startDate, query.endDate),
  };
  const incFilter = {
    project: { $in: projectIds },
    ...buildDateFilter('reportedAt', query.startDate, query.endDate),
  };
  const relFilter = {
    project: { $in: projectIds },
    ...buildDateFilter('releaseDate', query.startDate, query.endDate),
  };

  const [
    depSummary,
    relSummary,
    incSummary,
    incSeverityAgg,
    trendAgg,
    envBreakdownAgg,
  ] = await Promise.all([
    Deployment.aggregate([
      { $match: depFilter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          rolledBack: { $sum: { $cond: [{ $eq: ['$status', 'Rolled Back'] }, 1, 0] } },
          avgDurationSeconds: { $avg: '$durationSeconds' },
        },
      },
    ]),
    Release.aggregate([
      { $match: relFilter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          deployed: { $sum: { $cond: [{ $eq: ['$status', 'Deployed'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          rolledBack: { $sum: { $cond: [{ $eq: ['$status', 'Rolled Back'] }, 1, 0] } },
          approved: { $sum: { $cond: [{ $eq: ['$status', 'Approved'] }, 1, 0] } },
        },
      },
    ]),
    Incident.aggregate([
      { $match: incFilter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          open: {
            $sum: { $cond: [{ $not: { $in: ['$status', ['Resolved', 'Closed']] } }, 1, 0] },
          },
          resolved: {
            $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0] },
          },
          avgResolutionMinutes: { $avg: '$resolutionTimeMinutes' },
        },
      },
    ]),
    Incident.aggregate([
      { $match: incFilter },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Deployment.aggregate([
      { $match: depFilter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$startedAt' } },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          rolledBack: { $sum: { $cond: [{ $eq: ['$status', 'Rolled Back'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Deployment.aggregate([
      { $match: depFilter },
      {
        $group: {
          _id: '$environment',
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const d = depSummary[0] || {
    total: 0,
    successful: 0,
    failed: 0,
    rolledBack: 0,
    avgDurationSeconds: null,
  };
  const r = relSummary[0] || { total: 0, deployed: 0, failed: 0, rolledBack: 0, approved: 0 };
  const inc = incSummary[0] || { total: 0, open: 0, resolved: 0, avgResolutionMinutes: null };

  const depDenominator = d.successful + d.failed;
  const deploymentSuccessRate =
    depDenominator > 0 ? Number(((d.successful / depDenominator) * 100).toFixed(1)) : 0;

  const relDenominator = r.deployed + r.failed + r.rolledBack;
  const releaseSuccessRate =
    relDenominator > 0 ? Number(((r.deployed / relDenominator) * 100).toFixed(1)) : 0;

  const severities = ['Critical', 'High', 'Medium', 'Low'];
  const sevMap = new Map(incSeverityAgg.map((i) => [i._id, i.count]));
  const incidentsBySeverity = severities.map((name) => ({
    name,
    count: sevMap.get(name) || 0,
  }));

  return {
    metrics: {
      totalDeployments: d.total,
      successfulDeployments: d.successful,
      failedDeployments: d.failed,
      rolledBackDeployments: d.rolledBack,
      deploymentSuccessRate,
      avgDeploymentDurationSeconds: d.avgDurationSeconds ? Math.round(d.avgDurationSeconds) : 0,
      totalReleases: r.total,
      deployedReleases: r.deployed,
      releaseSuccessRate,
      totalIncidents: inc.total,
      openIncidents: inc.open,
      resolvedIncidents: inc.resolved,
      avgResolutionTimeMinutes: inc.avgResolutionMinutes
        ? Number(inc.avgResolutionMinutes.toFixed(1))
        : 0,
    },
    charts: {
      incidentsBySeverity,
      deploymentTrends: trendAgg.map((t) => ({
        date: t._id,
        successful: t.successful,
        failed: t.failed,
        rolledBack: t.rolledBack,
        total: t.total,
      })),
      environmentBreakdown: envBreakdownAgg.map((e) => ({
        environment: e._id,
        total: e.total,
        successful: e.successful,
        failed: e.failed,
      })),
    },
  };
};

const exportCsv = async (query, user) => {
  const type = query.type || 'deployments';
  const projectIds = await getScopedProjectIds(query, user);

  if (type === 'deployments') {
    const filter = {
      project: { $in: projectIds },
      ...buildDateFilter('startedAt', query.startDate, query.endDate),
    };
    const rows = await Deployment.find(filter)
      .sort({ startedAt: -1 })
      .populate('project', 'name key')
      .populate('release', 'title version')
      .populate('triggeredBy', 'fullName email')
      .lean();

    const csv = toCsv(
      [
        { label: 'ID', key: '_id' },
        { label: 'Project Key', value: (r) => r.project?.key || '' },
        { label: 'Project Name', value: (r) => r.project?.name || '' },
        { label: 'Release Title', value: (r) => r.release?.title || '' },
        { label: 'Version', key: 'version' },
        { label: 'Environment', key: 'environment' },
        { label: 'Status', key: 'status' },
        { label: 'Triggered By', value: (r) => r.triggeredBy?.fullName || '' },
        { label: 'Started At', key: 'startedAt' },
        { label: 'Completed At', key: 'completedAt' },
        { label: 'Duration (s)', key: 'durationSeconds' },
        { label: 'Notes', key: 'notes' },
      ],
      rows
    );
    return { filename: 'opspilot-deployments-report.csv', csv };
  }

  if (type === 'incidents') {
    const filter = {
      project: { $in: projectIds },
      ...buildDateFilter('reportedAt', query.startDate, query.endDate),
    };
    const rows = await Incident.find(filter)
      .sort({ reportedAt: -1 })
      .populate('project', 'name key')
      .populate('relatedDeployment', 'version environment')
      .populate('assignedEngineer', 'fullName')
      .lean();

    const csv = toCsv(
      [
        { label: 'ID', key: '_id' },
        { label: 'Title', key: 'title' },
        { label: 'Project Key', value: (r) => r.project?.key || '' },
        { label: 'Severity', key: 'severity' },
        { label: 'Status', key: 'status' },
        { label: 'Related Version', value: (r) => r.relatedDeployment?.version || '' },
        { label: 'Assigned Engineer', value: (r) => r.assignedEngineer?.fullName || 'Unassigned' },
        { label: 'Reported At', key: 'reportedAt' },
        { label: 'Resolved At', key: 'resolvedAt' },
        { label: 'Resolution Time (min)', key: 'resolutionTimeMinutes' },
        { label: 'Resolution Notes', key: 'resolutionNotes' },
      ],
      rows
    );
    return { filename: 'opspilot-incidents-report.csv', csv };
  }

  if (type === 'releases') {
    const filter = {
      project: { $in: projectIds },
      ...buildDateFilter('releaseDate', query.startDate, query.endDate),
    };
    const docs = await Release.find(filter)
      .sort({ releaseDate: -1 })
      .populate('project', 'name key')
      .populate('assignedEngineer', 'fullName')
      .populate('approvedBy', 'fullName');

    const rows = docs.map((d) => d.toJSON());

    const csv = toCsv(
      [
        { label: 'ID', key: '_id' },
        { label: 'Project Key', value: (r) => r.project?.key || '' },
        { label: 'Title', key: 'title' },
        { label: 'Version', key: 'version' },
        { label: 'Target Environment', key: 'targetEnvironment' },
        { label: 'Status', key: 'status' },
        { label: 'Readiness (%)', value: (r) => r.readiness?.readinessPercentage ?? 0 },
        { label: 'Assigned Engineer', value: (r) => r.assignedEngineer?.fullName || '' },
        { label: 'Approved By', value: (r) => r.approvedBy?.fullName || '' },
        { label: 'Release Date', key: 'releaseDate' },
      ],
      rows
    );
    return { filename: 'opspilot-releases-report.csv', csv };
  }

  throw new ApiError(400, 'Invalid export type. Use deployments, incidents, or releases.');
};

module.exports = { getAnalyticsOverview, exportCsv };
