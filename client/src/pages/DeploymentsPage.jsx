import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Plus, Server, Trash2 } from 'lucide-react';
import { deploymentService, projectService, releaseService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { DEPLOYMENT_STATUSES, ENVIRONMENTS } from '../utils/constants';
import {
  extractApiError,
  extractFieldErrors,
  formatDateTime,
  formatDurationSeconds,
} from '../utils/formatters';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
} from '../components/common';

const EMPTY_FORM = {
  project: '',
  release: '',
  environment: 'Staging',
  status: 'Pending',
  commitRef: '',
  notes: '',
};

export const DeploymentsPage = () => {
  const { canWrite } = useAuth();
  const { toast } = useToast();

  const [deployments, setDeployments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [projects, setProjects] = useState([]);
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [envFilter, setEnvFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('-startedAt');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchDeployments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await deploymentService.list({
        page,
        limit: 10,
        sort,
        search: debouncedSearch || undefined,
        environment: envFilter || undefined,
        status: statusFilter || undefined,
      });
      setDeployments(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load deployment records.'));
    } finally {
      setLoading(false);
    }
  }, [page, sort, debouncedSearch, envFilter, statusFilter]);

  useEffect(() => {
    fetchDeployments();
  }, [fetchDeployments]);

  useEffect(() => {
    projectService.list({ limit: 100 }).then((r) => setProjects(r.data || [])).catch(() => {});
    releaseService.list({ limit: 100 }).then((r) => setReleases(r.data || [])).catch(() => {});
  }, []);

  const projectReleases = releases.filter((r) => (r.project?._id || r.project) === form.project);

  const openCreateModal = () => {
    const firstProj = projects[0]?._id || '';
    const firstRel = releases.find((r) => (r.project?._id || r.project) === firstProj)?._id || '';
    setForm({ ...EMPTY_FORM, project: firstProj, release: firstRel });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.project) errs.project = 'Project is required.';
    if (!form.release) errs.release = 'Release is required.';
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }
    setSaving(true);
    try {
      await deploymentService.create(form);
      toast.success('Deployment record created.');
      setModalOpen(false);
      fetchDeployments();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not create deployment record.'));
      setFieldErrors(extractFieldErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deploymentService.remove(deleteTarget._id);
      toast.success('Deployment record deleted.');
      setDeleteTarget(null);
      fetchDeployments();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete deployment.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Deployment Records"
        subtitle="Track operational deployment history, environment promotions, durations, and state transitions."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Deployments' }]}
        actions={
          canWrite && (
            <button type="button" onClick={openCreateModal} className="btn-primary">
              <Plus className="h-4 w-4" /> Record Deployment
            </button>
          )
        }
      />

      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-100/70 px-4 py-2.5 text-xs text-slate-600">
        <strong>Note:</strong> Deployment entries are operational records managed in MongoDB for tracking and governance. OpsPilot does not trigger live cloud infrastructure deployments.
      </div>

      <div className="card p-4 mb-6 flex flex-col lg:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by version, commit ref, or notes..."
          className="flex-1"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={envFilter}
            onChange={(e) => {
              setEnvFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[145px]"
          >
            <option value="">All Environments</option>
            {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[140px]"
          >
            <option value="">All Statuses</option>
            {DEPLOYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="input-field w-auto min-w-[155px]"
          >
            <option value="-startedAt">Latest First</option>
            <option value="startedAt">Oldest First</option>
            <option value="-durationSeconds">Longest Duration</option>
          </select>
        </div>
      </div>

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={fetchDeployments} /></div>}

      {loading ? (
        <LoadingSpinner label="Loading deployment records..." />
      ) : deployments.length === 0 ? (
        <EmptyState
          icon={Server}
          title="No deployment records found"
          description="Log your first deployment record to begin tracking release velocity and success rates."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Project &amp; Release</th>
                  <th className="table-header">Environment</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Triggered By</th>
                  <th className="table-header">Started</th>
                  <th className="table-header">Duration</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {deployments.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50">
                    <td className="table-cell">
                      <Link to={`/deployments/${d._id}`} className="font-semibold text-slate-900 hover:text-brand-600">
                        {d.project?.key} <span className="font-mono text-xs text-brand-600">{d.version}</span>
                      </Link>
                      <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                        {d.release?.title}
                        {d.commitRef ? ` • #${d.commitRef}` : ''}
                      </p>
                    </td>
                    <td className="table-cell"><StatusBadge status={d.environment} /></td>
                    <td className="table-cell"><StatusBadge status={d.status} /></td>
                    <td className="table-cell text-xs text-slate-700">{d.triggeredBy?.fullName}</td>
                    <td className="table-cell text-xs text-slate-500 whitespace-nowrap">{formatDateTime(d.startedAt)}</td>
                    <td className="table-cell text-xs font-mono text-slate-600">{formatDurationSeconds(d.durationSeconds)}</td>
                    <td className="table-cell text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link to={`/deployments/${d._id}`} className="btn-secondary px-2.5 py-1 text-xs">
                          View
                        </Link>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(d)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete deployment"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record New Deployment"
        subtitle="Production records require an approved release. Status transitions are strictly validated."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text" htmlFor="dep-project">Project *</label>
              <select
                id="dep-project"
                value={form.project}
                onChange={(e) => {
                  const nextProj = e.target.value;
                  const firstRel = releases.find((r) => (r.project?._id || r.project) === nextProj)?._id || '';
                  setForm((p) => ({ ...p, project: nextProj, release: firstRel }));
                }}
                className={`input-field ${fieldErrors.project ? 'input-error' : ''}`}
              >
                <option value="">Select project...</option>
                {projects.map((p) => <option key={p._id} value={p._id}>{p.key} — {p.name}</option>)}
              </select>
              {fieldErrors.project && <p className="mt-1 text-xs text-rose-600">{fieldErrors.project}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="dep-release">Release *</label>
              <select
                id="dep-release"
                value={form.release}
                onChange={(e) => setForm((p) => ({ ...p, release: e.target.value }))}
                className={`input-field ${fieldErrors.release ? 'input-error' : ''}`}
              >
                <option value="">Select release...</option>
                {projectReleases.map((r) => (
                  <option key={r._id} value={r._id}>{r.version} — {r.title} ({r.status})</option>
                ))}
              </select>
              {fieldErrors.release && <p className="mt-1 text-xs text-rose-600">{fieldErrors.release}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="label-text" htmlFor="dep-env">Environment</label>
              <select
                id="dep-env"
                value={form.environment}
                onChange={(e) => setForm((p) => ({ ...p, environment: e.target.value }))}
                className="input-field"
              >
                {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="dep-status">Initial Status</label>
              <select
                id="dep-status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="input-field"
              >
                {DEPLOYMENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="dep-commit">Commit Ref</label>
              <input
                id="dep-commit"
                type="text"
                value={form.commitRef}
                onChange={(e) => setForm((p) => ({ ...p, commitRef: e.target.value }))}
                placeholder="a4f91b2"
                className="input-field font-mono"
              />
            </div>
          </div>

          <div>
            <label className="label-text" htmlFor="dep-notes">Deployment Notes</label>
            <textarea
              id="dep-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Rollout strategy, canary checks, or post-deployment verification notes..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Record
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete deployment record?"
        message={`Remove deployment record ${deleteTarget?.version} (${deleteTarget?.environment})? Linked incidents will be unlinked.`}
        confirmLabel="Delete Record"
      />
    </div>
  );
};
