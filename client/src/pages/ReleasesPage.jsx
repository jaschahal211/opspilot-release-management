import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Edit2, Loader2, Plus, Rocket, Trash2 } from 'lucide-react';
import { projectService, releaseService, userService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { ENVIRONMENTS, RELEASE_STATUSES } from '../utils/constants';
import { extractApiError, extractFieldErrors, formatDate } from '../utils/formatters';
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
import { ReadinessMeter } from '../components/domain';

const EMPTY_FORM = {
  title: '',
  project: '',
  version: '',
  targetEnvironment: 'Production',
  assignedEngineer: '',
  releaseDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
  releaseNotes: '',
  status: 'Planned',
};

export const ReleasesPage = () => {
  const { canWrite } = useAuth();
  const { toast } = useToast();

  const [releases, setReleases] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [projects, setProjects] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchReleases = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await releaseService.list({
        page,
        limit: 10,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        project: projectFilter || undefined,
      });
      setReleases(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load releases.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, projectFilter]);

  useEffect(() => {
    fetchReleases();
  }, [fetchReleases]);

  useEffect(() => {
    projectService.list({ limit: 100 }).then((r) => setProjects(r.data || [])).catch(() => {});
    userService.getAssignable().then((u) => setEngineers(u || [])).catch(() => {});
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, project: projects[0]?._id || '' });
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (rel) => {
    setEditing(rel);
    setForm({
      title: rel.title,
      project: rel.project?._id || '',
      version: rel.version,
      targetEnvironment: rel.targetEnvironment,
      assignedEngineer: rel.assignedEngineer?._id || '',
      releaseDate: rel.releaseDate ? new Date(rel.releaseDate).toISOString().slice(0, 10) : '',
      releaseNotes: rel.releaseNotes || '',
      status: rel.status,
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.title.trim().length < 2) errs.title = 'Release title is required.';
    if (!form.project) errs.project = 'Select a project.';
    if (!/^v?\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(form.version.trim())) {
      errs.version = 'Use semantic versioning (e.g., v1.2.0 or 1.2.0-rc.1).';
    }
    if (!form.releaseDate) errs.releaseDate = 'Release date is required.';
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const payload = {
        title: form.title.trim(),
        project: form.project,
        version: form.version.trim(),
        targetEnvironment: form.targetEnvironment,
        assignedEngineer: form.assignedEngineer || undefined,
        releaseDate: new Date(form.releaseDate).toISOString(),
        releaseNotes: form.releaseNotes,
      };
      if (editing) {
        await releaseService.update(editing._id, payload);
        toast.success(`Release ${payload.version} updated.`);
      } else {
        payload.status = form.status;
        await releaseService.create(payload);
        toast.success(`Release ${payload.version} created.`);
      }
      setModalOpen(false);
      fetchReleases();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save release.'));
      setFieldErrors(extractFieldErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await releaseService.remove(deleteTarget._id);
      toast.success(`Deleted release ${deleteTarget.version}.`);
      setDeleteTarget(null);
      fetchReleases();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete release.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Release Management"
        subtitle="Plan software releases, verify readiness checklists, and coordinate approvals."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Releases' }]}
        actions={
          <>
            <Link to="/readiness" className="btn-secondary">
              <CheckSquare className="h-4 w-4" /> Readiness Board
            </Link>
            {canWrite && (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" /> New Release
              </button>
            )}
          </>
        }
      />

      <div className="card p-4 mb-6 flex flex-col lg:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search releases by title, version, or notes..."
          className="flex-1"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[170px]"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>{p.key} — {p.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[170px]"
          >
            <option value="">All Statuses</option>
            {RELEASE_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorAlert message={error} onRetry={fetchReleases} />
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading releases..." />
      ) : releases.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No releases found"
          description="Plan your first release to start tracking readiness checks and approvals."
          action={
            canWrite && projects.length > 0 ? (
              <button type="button" onClick={openCreate} className="btn-primary">
                <Plus className="h-4 w-4" /> Create Release
              </button>
            ) : null
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Release</th>
                  <th className="table-header">Project</th>
                  <th className="table-header">Env</th>
                  <th className="table-header">Readiness</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Engineer</th>
                  <th className="table-header">Target Date</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {releases.map((rel) => (
                  <tr key={rel._id} className="hover:bg-slate-50 transition-colors">
                    <td className="table-cell">
                      <Link to={`/releases/${rel._id}`} className="font-semibold text-slate-900 hover:text-brand-600">
                        {rel.title}
                      </Link>
                      <p className="font-mono text-xs text-brand-600 mt-0.5">{rel.version}</p>
                    </td>
                    <td className="table-cell">
                      <Link to={`/projects/${rel.project?._id}`} className="text-xs font-medium text-slate-700 hover:underline">
                        <span className="font-mono font-semibold text-slate-900">{rel.project?.key}</span>
                        <span className="block text-[11px] text-slate-500">{rel.project?.name}</span>
                      </Link>
                    </td>
                    <td className="table-cell"><StatusBadge status={rel.targetEnvironment} /></td>
                    <td className="table-cell min-w-[170px]"><ReadinessMeter readiness={rel.readiness} /></td>
                    <td className="table-cell"><StatusBadge status={rel.status} /></td>
                    <td className="table-cell text-xs text-slate-600">
                      {rel.assignedEngineer?.fullName || 'Unassigned'}
                    </td>
                    <td className="table-cell text-xs text-slate-500 whitespace-nowrap">
                      {formatDate(rel.releaseDate)}
                    </td>
                    <td className="table-cell text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Link to={`/releases/${rel._id}`} className="btn-secondary px-2.5 py-1 text-xs">
                          Details
                        </Link>
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(rel)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                              title="Edit release"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rel)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              title="Delete release"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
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

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Release ${editing.version}` : 'Plan New Release'}
        subtitle="Associate a versioned release with a project and target date."
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div>
            <label className="label-text" htmlFor="rel-title">Release Title *</label>
            <input
              id="rel-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., SAML 2.0 Metadata Auto-Sync"
              className={`input-field ${fieldErrors.title ? 'input-error' : ''}`}
            />
            {fieldErrors.title && <p className="mt-1 text-xs text-rose-600">{fieldErrors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label-text" htmlFor="rel-project">Project *</label>
              <select
                id="rel-project"
                value={form.project}
                disabled={Boolean(editing)}
                onChange={(e) => setForm((p) => ({ ...p, project: e.target.value }))}
                className={`input-field ${fieldErrors.project ? 'input-error' : ''}`}
              >
                <option value="">Select project...</option>
                {projects.map((p) => <option key={p._id} value={p._id}>{p.key} — {p.name}</option>)}
              </select>
              {fieldErrors.project && <p className="mt-1 text-xs text-rose-600">{fieldErrors.project}</p>}
            </div>
            <div>
              <label className="label-text" htmlFor="rel-version">Version (SemVer) *</label>
              <input
                id="rel-version"
                type="text"
                value={form.version}
                onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                placeholder="v2.5.0"
                className={`input-field font-mono ${fieldErrors.version ? 'input-error' : ''}`}
              />
              {fieldErrors.version && <p className="mt-1 text-xs text-rose-600">{fieldErrors.version}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="label-text" htmlFor="rel-env">Target Env</label>
              <select
                id="rel-env"
                value={form.targetEnvironment}
                onChange={(e) => setForm((p) => ({ ...p, targetEnvironment: e.target.value }))}
                className="input-field"
              >
                {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="rel-date">Release Date *</label>
              <input
                id="rel-date"
                type="date"
                value={form.releaseDate}
                onChange={(e) => setForm((p) => ({ ...p, releaseDate: e.target.value }))}
                className={`input-field ${fieldErrors.releaseDate ? 'input-error' : ''}`}
              />
              {fieldErrors.releaseDate && <p className="mt-1 text-xs text-rose-600">{fieldErrors.releaseDate}</p>}
            </div>
            {!editing && (
              <div>
                <label className="label-text" htmlFor="rel-status">Initial Status</label>
                <select
                  id="rel-status"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="input-field"
                >
                  <option value="Draft">Draft</option>
                  <option value="Planned">Planned</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="label-text" htmlFor="rel-eng">Assigned Engineer</label>
            <select
              id="rel-eng"
              value={form.assignedEngineer}
              onChange={(e) => setForm((p) => ({ ...p, assignedEngineer: e.target.value }))}
              className="input-field"
            >
              <option value="">Assign to me</option>
              {engineers.map((eng) => (
                <option key={eng._id} value={eng._id}>{eng.fullName} ({eng.role})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text" htmlFor="rel-notes">Release Notes</label>
            <textarea
              id="rel-notes"
              rows={4}
              value={form.releaseNotes}
              onChange={(e) => setForm((p) => ({ ...p, releaseNotes: e.target.value }))}
              placeholder="Summarize features, fixes, migrations, and rollback notes..."
              className="input-field"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Create Release'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete release?"
        message={`Deleting "${deleteTarget?.title}" (${deleteTarget?.version}) will also remove its associated deployment records.`}
        confirmLabel="Delete Release"
      />
    </div>
  );
};
