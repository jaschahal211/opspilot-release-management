import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Clock,
  Download,
  Gauge,
  Loader2,
  Rocket,
  Server,
} from 'lucide-react';
import { analyticsService, projectService } from '../services';
import { useToast } from '../context/ToastContext';
import {
  extractApiError,
  formatDurationSeconds,
  formatResolutionMinutes,
} from '../utils/formatters';
import {
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  StatCard,
} from '../components/common';
import {
  DeploymentTrendChart,
  EnvironmentBarChart,
  IncidentSeverityBarChart,
} from '../components/charts/DashboardCharts';

export const AnalyticsPage = () => {
  const { toast } = useToast();
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsService.getOverview({
        project: projectFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load analytics.'));
    } finally {
      setLoading(false);
    }
  }, [projectFilter, startDate, endDate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    projectService.list({ limit: 100 }).then((r) => setProjects(r.data || [])).catch(() => {});
  }, []);

  const handleExport = async (type) => {
    setExporting(type);
    try {
      const filename = await analyticsService.exportCsv({
        type,
        project: projectFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(extractApiError(err, 'CSV export failed.'));
    } finally {
      setExporting('');
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports & Analytics"
        subtitle="Filter operational metrics by date range or project and export CSV reports."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Analytics' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            {['deployments', 'incidents', 'releases'].map((type) => (
              <button
                key={type}
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport(type)}
                className="btn-secondary text-xs capitalize"
              >
                {exporting === type ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Export {type} CSV
              </button>
            ))}
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="card p-4 mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="label-text" htmlFor="an-proj">Project Scope</label>
          <select
            id="an-proj"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="input-field"
          >
            <option value="">All Authorized Projects</option>
            {projects.map((p) => <option key={p._id} value={p._id}>{p.key} — {p.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label-text" htmlFor="an-start">Start Date</label>
          <input
            id="an-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-text" htmlFor="an-end">End Date</label>
          <input
            id="an-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => {
              setProjectFilter('');
              setStartDate('');
              setEndDate('');
            }}
            className="btn-secondary w-full"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={loadAnalytics} /></div>}

      {loading ? (
        <LoadingSpinner label="Computing report metrics..." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
            <StatCard
              title="Deployment Success Rate"
              value={`${data.metrics.deploymentSuccessRate}%`}
              subtitle={`${data.metrics.successfulDeployments} ok / ${data.metrics.failedDeployments} failed`}
              icon={Gauge}
              accent="emerald"
            />
            <StatCard
              title="Total Deployments"
              value={data.metrics.totalDeployments}
              subtitle={`Avg duration: ${formatDurationSeconds(data.metrics.avgDeploymentDurationSeconds)}`}
              icon={Server}
              accent="brand"
            />
            <StatCard
              title="Release Success Rate"
              value={`${data.metrics.releaseSuccessRate}%`}
              subtitle={`${data.metrics.deployedReleases} deployed / ${data.metrics.totalReleases} total`}
              icon={Rocket}
              accent="indigo"
            />
            <StatCard
              title="Avg Incident Resolution"
              value={formatResolutionMinutes(data.metrics.avgResolutionTimeMinutes)}
              subtitle={`${data.metrics.openIncidents} open • ${data.metrics.resolvedIncidents} resolved`}
              icon={Clock}
              accent="amber"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2 mb-6">
            <div className="card p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Deployment Trend Analysis</h2>
                  <p className="text-xs text-slate-500">Successful vs failed deployments over the selected window</p>
                </div>
                <BarChart3 className="h-4 w-4 text-slate-400" />
              </div>
              <DeploymentTrendChart data={data.charts.deploymentTrends} />
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Environment Reliability</h2>
                  <p className="text-xs text-slate-500">Outcomes grouped by target environment</p>
                </div>
                <Server className="h-4 w-4 text-slate-400" />
              </div>
              <EnvironmentBarChart data={data.charts.environmentBreakdown} />
            </div>

            <div className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Incidents by Severity</h2>
                  <p className="text-xs text-slate-500">Impact breakdown for filtered incidents</p>
                </div>
                <AlertTriangle className="h-4 w-4 text-slate-400" />
              </div>
              <IncidentSeverityBarChart data={data.charts.incidentsBySeverity} />
            </div>
          </div>
        </>
      )}
    </div>
  );
};
