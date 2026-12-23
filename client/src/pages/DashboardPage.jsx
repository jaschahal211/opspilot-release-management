import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  Gauge,
  RefreshCw,
  Rocket,
  Server,
  XCircle,
} from 'lucide-react';
import { dashboardService } from '../services';
import { useAuth } from '../context/AuthContext';
import { extractApiError, formatDate, formatRelativeTime } from '../utils/formatters';
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/common';
import { ReadinessMeter } from '../components/domain';
import {
  DeploymentStatusPieChart,
  DeploymentTrendChart,
  IncidentSeverityBarChart,
  ReleaseStatusBarChart,
} from '../components/charts/DashboardCharts';

export const DashboardPage = () => {
  const { user, canWrite } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const summary = await dashboardService.getSummary();
      setData(summary);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load dashboard summary.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingSpinner fullPage label="Aggregating operational metrics from MongoDB..." />;
  if (error) return <ErrorAlert message={error} onRetry={loadDashboard} />;

  const { metrics, charts, lists } = data;
  const isCompletelyEmpty =
    metrics.totalProjects === 0 && metrics.totalReleases === 0 && metrics.totalDeployments === 0;

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${user?.fullName?.split(' ')[0] || 'Operator'}`}
        subtitle="Live operational metrics computed directly from MongoDB records."
        actions={
          <>
            <button type="button" onClick={loadDashboard} className="btn-secondary">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            {canWrite && (
              <Link to="/releases" className="btn-primary">
                <Rocket className="h-4 w-4" /> Manage Releases
              </Link>
            )}
          </>
        }
      />

      {isCompletelyEmpty && (
        <div className="mb-6">
          <EmptyState
            icon={FolderKanban}
            title="Your operational workspace is ready"
            description="Create your first project to start tracking releases, readiness checklists, deployments, and incidents."
            action={
              canWrite ? (
                <Link to="/projects" className="btn-primary">
                  Create First Project <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null
            }
          />
        </div>
      )}

      {/* Critical Alerts Banner */}
      {lists.criticalAlerts?.length > 0 && (
        <div className="mb-6 rounded-xl border border-rose-200 bg-rose-50/90 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-rose-800">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              <h2 className="text-sm font-bold">
                Active Critical &amp; High Alerts ({lists.criticalAlerts.length})
              </h2>
            </div>
            <Link to="/incidents" className="text-xs font-semibold text-rose-700 hover:underline">
              Open Incident Console →
            </Link>
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            {lists.criticalAlerts.slice(0, 4).map((alert) => (
              <Link
                key={alert._id}
                to={`/incidents/${alert._id}`}
                className="flex items-center justify-between gap-3 rounded-lg bg-white border border-rose-100 px-3.5 py-2.5 hover:border-rose-300 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{alert.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {alert.project?.key} • {formatRelativeTime(alert.reportedAt)}
                  </p>
                </div>
                <StatusBadge status={alert.severity} />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* 6 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 mb-6">
        <StatCard
          title="Total Projects"
          value={metrics.totalProjects}
          subtitle="Authorized services tracked"
          icon={FolderKanban}
          accent="brand"
        />
        <StatCard
          title="Total Releases"
          value={metrics.totalReleases}
          subtitle="Across all lifecycle stages"
          icon={Rocket}
          accent="indigo"
        />
        <StatCard
          title="Successful Deployments"
          value={metrics.successfulDeployments}
          subtitle={`Out of ${metrics.totalDeployments} recorded`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Failed Deployments"
          value={metrics.failedDeployments}
          subtitle="Requires investigation or rollback"
          icon={XCircle}
          accent="rose"
        />
        <StatCard
          title="Active Incidents"
          value={metrics.activeIncidents}
          subtitle="Open, investigating, or monitoring"
          icon={AlertTriangle}
          accent="amber"
        />
        <StatCard
          title="Deployment Success Rate"
          value={`${metrics.deploymentSuccessRate}%`}
          subtitle="Successful / (Successful + Failed)"
          icon={Gauge}
          accent={metrics.deploymentSuccessRate >= 80 ? 'emerald' : 'amber'}
        />
      </div>

      {/* 4 Interactive Charts */}
      <div className="grid gap-6 lg:grid-cols-2 mb-6">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Deployment Trends Over Time</h2>
              <p className="text-xs text-slate-500">Daily successful vs failed deployment records</p>
            </div>
            <Server className="h-4 w-4 text-slate-400" />
          </div>
          <DeploymentTrendChart data={charts.deploymentTrends} />
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Deployment Outcomes</h2>
              <p className="text-xs text-slate-500">Distribution by current deployment status</p>
            </div>
            <Gauge className="h-4 w-4 text-slate-400" />
          </div>
          <DeploymentStatusPieChart data={charts.deploymentStatusBreakdown} />
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Incidents by Severity</h2>
              <p className="text-xs text-slate-500">All recorded incidents categorized by impact</p>
            </div>
            <AlertTriangle className="h-4 w-4 text-slate-400" />
          </div>
          <IncidentSeverityBarChart data={charts.incidentsBySeverity} />
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Releases by Status</h2>
              <p className="text-xs text-slate-500">Release pipeline distribution</p>
            </div>
            <Rocket className="h-4 w-4 text-slate-400" />
          </div>
          <ReleaseStatusBarChart data={charts.releasesByStatus} />
        </div>
      </div>

      {/* Upcoming Releases & Recent Activity */}
      <div className="grid gap-6 xl:grid-cols-2 mb-6">
        {/* Upcoming Releases */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Releases</h2>
            <Link to="/releases" className="text-xs font-semibold text-brand-600 hover:underline">
              View all →
            </Link>
          </div>
          {lists.upcomingReleases.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">No upcoming releases scheduled.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {lists.upcomingReleases.map((rel) => (
                <Link
                  key={rel._id}
                  to={`/releases/${rel._id}`}
                  className="block px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <span className="text-xs font-mono font-semibold text-brand-600 mr-2">
                        {rel.project?.key} {rel.version}
                      </span>
                      <span className="text-sm font-medium text-slate-900">{rel.title}</span>
                    </div>
                    <StatusBadge status={rel.status} />
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex-1 max-w-[200px]">
                      <ReadinessMeter readiness={rel.readiness} />
                    </div>
                    <span className="text-xs text-slate-500">Target: {formatDate(rel.releaseDate)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-slate-400" />
              <h2 className="text-sm font-semibold text-slate-900">Recent Operational Activity</h2>
            </div>
            {user?.role !== 'Viewer' && (
              <Link to="/audit-logs" className="text-xs font-semibold text-brand-600 hover:underline">
                Audit log →
              </Link>
            )}
          </div>
          {lists.recentActivity.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">No recent activity recorded.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {lists.recentActivity.map((log) => (
                <li key={log._id} className="px-5 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-800 leading-snug">
                      {log.description}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {log.user?.fullName || log.userEmail} • {log.entityType}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    {formatRelativeTime(log.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Deployments & Recent Incidents */}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Recent Deployments</h2>
            <Link to="/deployments" className="text-xs font-semibold text-brand-600 hover:underline">
              View all →
            </Link>
          </div>
          {lists.recentDeployments.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">No deployments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-header">Project / Version</th>
                    <th className="table-header">Env</th>
                    <th className="table-header">Status</th>
                    <th className="table-header">When</th>
                  </tr>
                </thead>
                <tbody>
                  {lists.recentDeployments.map((dep) => (
                    <tr key={dep._id} className="hover:bg-slate-50">
                      <td className="table-cell">
                        <Link to={`/deployments/${dep._id}`} className="font-medium text-slate-900 hover:text-brand-600">
                          {dep.project?.key} <span className="font-mono text-xs">{dep.version}</span>
                        </Link>
                      </td>
                      <td className="table-cell"><StatusBadge status={dep.environment} /></td>
                      <td className="table-cell"><StatusBadge status={dep.status} /></td>
                      <td className="table-cell text-xs text-slate-500">{formatRelativeTime(dep.startedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Recent Incidents</h2>
            <Link to="/incidents" className="text-xs font-semibold text-brand-600 hover:underline">
              View all →
            </Link>
          </div>
          {lists.recentIncidents.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-400">No incidents recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-header">Incident</th>
                    <th className="table-header">Severity</th>
                    <th className="table-header">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lists.recentIncidents.map((inc) => (
                    <tr key={inc._id} className="hover:bg-slate-50">
                      <td className="table-cell">
                        <Link to={`/incidents/${inc._id}`} className="font-medium text-slate-900 hover:text-brand-600 line-clamp-1">
                          {inc.title}
                        </Link>
                        <p className="text-[11px] text-slate-500">{inc.project?.key} • {formatRelativeTime(inc.reportedAt)}</p>
                      </td>
                      <td className="table-cell"><StatusBadge status={inc.severity} /></td>
                      <td className="table-cell"><StatusBadge status={inc.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
