import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Loader2, Plus, Trash2 } from 'lucide-react';
import { deploymentService, incidentService, projectService, userService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants';
import {
  extractApiError,
  extractFieldErrors,
  formatRelativeTime,
  formatResolutionMinutes,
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
  title: '',
  description: '',
  severity: 'High',
  project: '',
  relatedDeployment: '',
  assignedEngineer: '',
};

export const IncidentsPage = () => {
  const { canWrite } = useAuth();
  const { toast } = useToast();

  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [projects, setProjects] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await incidentService.list({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        severity: severityFilter || undefined,
        status: statusFilter || undefined,
      });
      setIncidents(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load incidents.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, severityFilter, statusFilter]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  useEffect(() => {
    projectService.list({ limit: 100 }).then((r) => setProjects(r.data || [])).catch(() => {});
    deploymentService.list({ limit: 100 }).then((r) => setDeployments(r.data || [])).catch(() => {});
    userService.getAssignable().then((u) => setUsers(u || [])).catch(() => {});
  }, []);

  const projectDeployments = deployments.filter(
    (d) => (d.project?._id || d.project) === form.project
  );

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, project: projects[0]?._id || '' });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.title.trim().length < 3) errs.title = 'Title must be at least 3 characters.';
    if (!form.description.trim()) errs.description = 'Description is required.';
    if (!form.project) errs.project = 'Select a project.';
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    try {
      await incidentService.create({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        relatedDeployment: form.relatedDeployment || undefined,
        assignedEngineer: form.assignedEngineer || undefined,
      });
      toast.success('Incident reported.');
      setModalOpen(false);
      fetchIncidents();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to report incident.'));
      setFieldErrors(extractFieldErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await incidentService.remove(deleteTarget._id);
      toast.success('Incident deleted.');
      setDeleteTarget(null);
      fetchIncidents();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete incident.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Incident Management"
        subtitle="Report operational incidents, track investigation notes, and measure resolution time."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Incidents' }]}
        actions={
          canWrite && (
            <button type="button" onClick={openCreate} className="btn-danger">
              <Plus className="h-4 w-4" /> Report Incident
            </button>
          )
        }
      />

      <div className="card p-4 mb-6 flex flex-col lg:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search incidents by title, description, or resolution..."
          className="flex-1"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[140px]"
          >
            <option value="">All Severities</option>
            {INCIDENT_SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[145px]"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active (Unresolved)</option>
            {INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={fetchIncidents} /></div>}

      {loading ? (
        <LoadingSpinner label="Loading incidents..." />
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No incidents found"
          description="No operational incidents match the current filter."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Incident</th>
                  <th className="table-header">Project</th>
                  <th className="table-header">Severity</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Assigned</th>
                  <th className="table-header">Resolution Time</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((inc) => {
                  const isCriticalOpen =
                    inc.severity === 'Critical' && !['Resolved', 'Closed'].includes(inc.status);
                  return (
                    <tr
                      key={inc._id}
                      className={isCriticalOpen ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50'}
                    >
                      <td className="table-cell max-w-xs">
                        <Link
                          to={`/incidents/${inc._id}`}
                          className="font-semibold text-slate-900 hover:text-brand-600 line-clamp-1"
                        >
                          {inc.title}
                        </Link>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Reported {formatRelativeTime(inc.reportedAt)}
                          {inc.relatedDeployment ? ` • ${inc.relatedDeployment.version}` : ''}
                        </p>
                      </td>
                      <td className="table-cell font-mono text-xs font-semibold text-slate-800">
                        {inc.project?.key}
                      </td>
                      <td className="table-cell"><StatusBadge status={inc.severity} /></td>
                      <td className="table-cell"><StatusBadge status={inc.status} /></td>
                      <td className="table-cell text-xs text-slate-600">
                        {inc.assignedEngineer?.fullName || 'Unassigned'}
                      </td>
                      <td className="table-cell text-xs font-medium text-slate-600">
                        {formatResolutionMinutes(inc.resolutionTimeMinutes)}
                      </td>
                      <td className="table-cell text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link to={`/incidents/${inc._id}`} className="btn-secondary px-2.5 py-1 text-xs">
                            Investigate
                          </Link>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(inc)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete incident"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Report New Incident"
        subtitle="Link the incident to the affected project and optional deployment."
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div>
            <label className="label-text" htmlFor="inc-title">Incident Title *</label>
            <input
              id="inc-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Elevated 502 errors on checkout API"
              className={`input-field ${fieldErrors.title ? 'input-error' : ''}`}
            />
            {fieldErrors.title && <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text" htmlFor="inc-proj">Project *</label>
              <select
                id="inc-proj"
                value={form.project}
                onChange={(e) => setForm((p) => ({ ...p, project: e.target.value, relatedDeployment: '' }))}
                className={`input-field ${fieldErrors.project ? 'input-error' : ''}`}
              >
                <option value="">Select project...</option>
                {projects.map((p) => <option key={p._id} value={p._id}>{p.key} — {p.name}</option>)}
              </select>
              {fieldErrors.project && <p className="mt-1 text-xs text-rose-600">{fieldErrors.project}</p>}
            </div>
            <div>
              <label className="label-text" htmlFor="inc-sev">Severity *</label>
              <select
                id="inc-sev"
                value={form.severity}
                onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
                className="input-field"
              >
                {INCIDENT_SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text" htmlFor="inc-dep">Related Deployment (optional)</label>
              <select
                id="inc-dep"
                value={form.relatedDeployment}
                onChange={(e) => setForm((p) => ({ ...p, relatedDeployment: e.target.value }))}
                className="input-field"
              >
                <option value="">None</option>
                {projectDeployments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.version} ({d.environment} — {d.status})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="inc-eng">Assign Engineer</label>
              <select
                id="inc-eng"
                value={form.assignedEngineer}
                onChange={(e) => setForm((p) => ({ ...p, assignedEngineer: e.target.value }))}
                className="input-field"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>{u.fullName} ({u.role})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text" htmlFor="inc-desc">Description *</label>
            <textarea
              id="inc-desc"
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe symptoms, affected users, and observed error messages..."
              className={`input-field ${fieldErrors.description ? 'input-error' : ''}`}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-danger">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Report Incident
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete incident?"
        message={`Permanently delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete Incident"
      />
    </div>
  );
};
