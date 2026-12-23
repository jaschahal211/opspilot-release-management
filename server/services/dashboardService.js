const Project = require('../models/Project');
const Release = require('../models/Release');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const AuditLog = require('../models/AuditLog');
const { getAuthorizedProjectIds } = require('./projectService');

const getDashboardSummary = async (user) => {
  const projectIds = await getAuthorizedProjectIds(user);
  const projectFilter = { project: { $in: projectIds } };

  const [
    totalProjects,
    totalReleases,
    successfulDeployments,
    failedDeployments,
    totalDeployments,
    activeIncidents,
    deploymentTrendAgg,
    deploymentStatusAgg,
    incidentSeverityAgg,
    releaseStatusAgg,
    recentDeployments,
    recentIncidents,
    upcomingReleases,
    criticalAlerts,
    recentActivity,
  ] = await Promise.all([
    Project.countDocuments({ _id: { $in: projectIds } }),
    Release.countDocuments(projectFilter),
    Deployment.countDocuments({ ...projectFilter, status: 'Successful' }),
    Deployment.countDocuments({ ...projectFilter, status: 'Failed' }),
    Deployment.countDocuments(projectFilter),
    Incident.countDocuments({ ...projectFilter, status: { $nin: ['Resolved', 'Closed'] } }),
    Deployment.aggregate([
      { $match: projectFilter },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$startedAt' },
          },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 30 },
    ]),
    Deployment.aggregate([
      { $match: projectFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: projectFilter },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Release.aggregate([
      { $match: projectFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Deployment.find(projectFilter)
      .sort({ startedAt: -1 })
      .limit(6)
      .populate('project', 'name key')
      .populate('release', 'title version')
      .populate('triggeredBy', 'fullName')
      .lean(),
    Incident.find(projectFilter)
      .sort({ reportedAt: -1 })
      .limit(6)
      .populate('project', 'name key')
      .populate('assignedEngineer', 'fullName')
      .lean(),
    Release.find({
      ...projectFilter,
      status: { $in: ['Draft', 'Planned', 'Ready for Approval', 'Approved'] },
    })
      .sort({ releaseDate: 1 })
      .limit(6)
      .populate('project', 'name key')
      .populate('assignedEngineer', 'fullName'),
    Incident.find({
      ...projectFilter,
      severity: { $in: ['Critical', 'High'] },
      status: { $nin: ['Resolved', 'Closed'] },
    })
      .sort({ severity: 1, reportedAt: -1 })
      .limit(5)
      .populate('project', 'name key')
      .lean(),
    AuditLog.find(
      user.role === 'Admin'
        ? {}
        : { $or: [{ user: user._id }, { project: { $in: projectIds } }] }
    )
      .sort({ timestamp: -1 })
      .limit(8)
      .populate('user', 'fullName role')
      .populate('project', 'name key')
      .lean(),
  ]);

  const completedDeployments = successfulDeployments + failedDeployments;
  const deploymentSuccessRate =
    completedDeployments > 0
      ? Number(((successfulDeployments / completedDeployments) * 100).toFixed(1))
      : 0;

  const deploymentStatuses = ['Successful', 'Failed', 'In Progress', 'Pending', 'Rolled Back'];
  const dStatusMap = new Map(deploymentStatusAgg.map((s) => [s._id, s.count]));
  const deploymentStatusBreakdown = deploymentStatuses.map((name) => ({
    name,
    value: dStatusMap.get(name) || 0,
  }));

  const severities = ['Critical', 'High', 'Medium', 'Low'];
  const sevMap = new Map(incidentSeverityAgg.map((s) => [s._id, s.count]));
  const incidentsBySeverity = severities.map((name) => ({
    name,
    count: sevMap.get(name) || 0,
  }));

  const releaseStatuses = Release.STATUSES;
  const rStatusMap = new Map(releaseStatusAgg.map((s) => [s._id, s.count]));
  const releasesByStatus = releaseStatuses.map((name) => ({
    name,
    count: rStatusMap.get(name) || 0,
  }));

  const deploymentTrends = deploymentTrendAgg.map((d) => ({
    date: d._id,
    successful: d.successful,
    failed: d.failed,
    total: d.total,
  }));

  return {
    metrics: {
      totalProjects,
      totalReleases,
      totalDeployments,
      successfulDeployments,
      failedDeployments,
      activeIncidents,
      deploymentSuccessRate,
    },
    charts: {
      deploymentTrends,
      deploymentStatusBreakdown,
      incidentsBySeverity,
      releasesByStatus,
    },
    lists: {
      recentDeployments,
      recentIncidents,
      upcomingReleases: upcomingReleases.map((r) => r.toJSON()),
      criticalAlerts,
      recentActivity,
    },
  };
};

module.exports = { getDashboardSummary };
