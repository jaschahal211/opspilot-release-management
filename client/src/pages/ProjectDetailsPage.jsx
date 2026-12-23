import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Rocket,
  Server,
  Trash2,
  Users,
} from 'lucide-react';
import { projectService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  extractApiError,
  formatDate,
  formatDurationSeconds,
  formatRelativeTime,
} from '../utils/formatters';
import {
  ConfirmDialog,
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/common';
import { ReadinessMeter } from '../components/domain';

export const ProjectDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectService.getById(id);
      setData(res);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load project details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await projectService.remove(id);
      toast.success('Project deleted.');
      navigate('/projects');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete project.'));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage label="Loading project details..." />;
  if (error) return <ErrorAlert message={error} onRetry={loadProject} />;

  const { project, stats, recentReleases, recentDeployments, recentIncidents } = data;
  const canDelete = isAdmin || (project.owner?._id || project.owner) === user?._id;

  return (
    <div>
      <PageHeader
        title={`${project.name}`}
        subtitle={`Project Key: ${project.key} • ${project.serviceTier}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Projects', to: '/projects' },
          { label: project.key },
        ]}
        actions={
          <>
            {project.repositoryUrl && (
              <a
                href={project.repositoryUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
              >
                <GitBranch className="h-4 w-4" /> Repo <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {canDelete && (
              <button type="button" onClick={() => setConfirmDelete(true)} className="btn-danger">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </>
        }
      />

      {/* Project Overview Banner */}
      <div className="card p-6 mb-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-navy-900 text-white">
                {project.key}
              </span>
              <StatusBadge status={project.status} />
              <StatusBadge status={project.environment} />
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {project.description || 'No description provided for this project.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
              <span>Owner: <strong className="text-slate-800">{project.owner?.fullName}</strong></span>
              <span>Created: <strong className="text-slate-700">{formatDate(project.createdAt)}</strong></span>
              <span>Updated: <strong className="text-slate-700">{formatDate(project.updatedAt)}</strong></span>
            </div>
          </div>

          <div className="min-w-[240px]">
            <div className="flex items-center gap-2 mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Users className="h-4 w-4" /> Team Members ({project.members?.length || 0})
            </div>
            <div className="space-y-1.5">
              {(project.members || []).map((m) => (
                <div key={m._id} className="flex items-center justify-between gap-2 text-xs bg-slate-50 rounded-lg px-3 py-1.5">
                  <span className="font-medium text-slate-800">{m.fullName}</span>
                  <StatusBadge status={m.role} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard title="Total Releases" value={stats.totalReleases} icon={Rocket} accent="indigo" />
        <StatCard title="Deployments" value={stats.totalDeployments} icon={Server} accent="brand" />
        <StatCard
          title="Success Rate"
          value={`${stats.deploymentSuccessRate}%`}
          subtitle={`${stats.successfulDeployments} successful`}
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="Active Incidents"
          value={stats.activeIncidents}
          icon={AlertTriangle}
          accent={stats.activeIncidents > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Releases */}
      <div className="card overflow-hidden mb-6">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Recent Releases</h2>
          <Link to="/releases" className="text-xs font-semibold text-brand-600 hover:underline">
            Manage releases →
          </Link>
        </div>
        {recentReleases.length === 0 ? (
          <p className="p-6 text-sm text-center text-slate-400">No releases associated with this project yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Version</th>
                  <th className="table-header">Title</th>
                  <th className="table-header">Readiness</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Target Date</th>
                </tr>
              </thead>
              <tbody>
                {recentReleases.map((rel) => (
                  <tr key={rel._id} className="hover:bg-slate-50">
                    <td className="table-cell font-mono text-xs font-semibold text-brand-600">
                      <Link to={`/releases/${rel._id}`}>{rel.version}</Link>
                    </td>
                    <td className="table-cell font-medium text-slate-900">
                      <Link to={`/releases/${rel._id}`} className="hover:text-brand-600">{rel.title}</Link>
                    </td>
                    <td className="table-cell w-48"><ReadinessMeter readiness={rel.readiness} /></td>
                    <td className="table-cell"><StatusBadge status={rel.status} /></td>
                    <td className="table-cell text-xs text-slate-500">{formatDate(rel.releaseDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Recent Deployments</h2>
          </div>
          {recentDeployments.length === 0 ? (
            <p className="p-6 text-sm text-center text-slate-400">No deployment records yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="table-header">Version</th>
                    <th className="table-header">Env</th>
                    <th className="table-header">Status</th>
                    <th className="table-header">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {recentDeployments.map((d) => (
                    <tr key={d._id} className="hover:bg-slate-50">
                      <td className="table-cell font-mono text-xs">
                        <Link to={`/deployments/${d._id}`} className="text-brand-600 hover:underline font-medium">
                          {d.version}
                        </Link>
                      </td>
                      <td className="table-cell"><StatusBadge status={d.environment} /></td>
                      <td className="table-cell"><StatusBadge status={d.status} /></td>
                      <td className="table-cell text-xs text-slate-500">{formatDurationSeconds(d.durationSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">Related Incidents</h2>
          </div>
          {recentIncidents.length === 0 ? (
            <p className="p-6 text-sm text-center text-slate-400">No incidents reported for this project.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentIncidents.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{inc.title}</p>
                    <p className="text-xs text-slate-500">{formatRelativeTime(inc.reportedAt)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={inc.severity} />
                    <StatusBadge status={inc.status} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete project?"
        message="This permanently removes the project along with its releases, deployments, and incidents."
        confirmLabel="Delete Project"
      />
    </div>
  );
};
