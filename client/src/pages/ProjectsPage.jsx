import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, FolderKanban, Loader2, Plus, Trash2 } from 'lucide-react';
import { projectService, userService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { ENVIRONMENTS, PROJECT_STATUSES, SERVICE_TIERS } from '../utils/constants';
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

const EMPTY_FORM = {
  name: '',
  key: '',
  description: '',
  environment: 'Staging',
  status: 'Active',
  serviceTier: 'Tier 2 - High',
  repositoryUrl: '',
  members: [],
};

export const ProjectsPage = () => {
  const { user, canWrite, isAdmin } = useAuth();
  const { toast } = useToast();

  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [assignableUsers, setAssignableUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [envFilter, setEnvFilter] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectService.list({
        page,
        limit: 9,
        sort,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        environment: envFilter || undefined,
      });
      setProjects(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load projects.'));
    } finally {
      setLoading(false);
    }
  }, [page, sort, debouncedSearch, statusFilter, envFilter]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    userService.getAssignable().then(setAssignableUsers).catch(() => {});
  }, []);

  const openCreateModal = () => {
    setEditingProject(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEditModal = (project) => {
    setEditingProject(project);
    setForm({
      name: project.name,
      key: project.key,
      description: project.description || '',
      environment: project.environment,
      status: project.status,
      serviceTier: project.serviceTier || 'Tier 2 - High',
      repositoryUrl: project.repositoryUrl || '',
      members: (project.members || []).map((m) => m._id || m),
    });
    setFieldErrors({});
    setModalOpen(true);
  };

  const toggleMember = (userId) => {
    setForm((prev) => ({
      ...prev,
      members: prev.members.includes(userId)
        ? prev.members.filter((id) => id !== userId)
        : [...prev.members, userId],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Project name must be at least 2 characters.';
    if (!/^[A-Z][A-Z0-9-]{1,14}$/i.test(form.key.trim())) {
      errs.key = 'Key must be 2–15 letters/digits/hyphens starting with a letter.';
    }
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const payload = { ...form, key: form.key.trim().toUpperCase(), name: form.name.trim() };
      if (editingProject) {
        await projectService.update(editingProject._id, payload);
        toast.success(`Project "${payload.name}" updated.`);
      } else {
        await projectService.create(payload);
        toast.success(`Project "${payload.name}" created.`);
      }
      setModalOpen(false);
      fetchProjects();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save project.'));
      setFieldErrors(extractFieldErrors(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await projectService.remove(deleteTarget._id);
      toast.success(`Deleted project "${deleteTarget.name}".`);
      setDeleteTarget(null);
      fetchProjects();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete project.'));
    } finally {
      setDeleting(false);
    }
  };

  const canDelete = (p) => isAdmin || (p.owner?._id || p.owner) === user?._id;

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Manage software services, ownership, environments, and release teams."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Projects' }]}
        actions={
          canWrite && (
            <button type="button" onClick={openCreateModal} className="btn-primary">
              <Plus className="h-4 w-4" /> New Project
            </button>
          )
        }
      />

      {/* Filter Toolbar */}
      <div className="card p-4 mb-6 flex flex-col lg:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by name, key, or description..."
          className="flex-1"
        />
        <div className="flex flex-wrap gap-3">
          <select
            value={envFilter}
            onChange={(e) => {
              setEnvFilter(e.target.value);
              setPage(1);
            }}
            className="input-field w-auto min-w-[150px]"
          >
            <option value="">All Environments</option>
            {ENVIRONMENTS.map((env) => (
              <option key={env} value={env}>{env}</option>
            ))}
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
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="input-field w-auto min-w-[150px]"
          >
            <option value="-createdAt">Newest First</option>
            <option value="name">Name (A–Z)</option>
            <option value="key">Key (A–Z)</option>
            <option value="-updatedAt">Recently Updated</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mb-6">
          <ErrorAlert message={error} onRetry={fetchProjects} />
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading projects..." />
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description={
            search || statusFilter || envFilter
              ? 'Try clearing or adjusting your filters.'
              : 'Create a project to organize releases, deployments, and incidents.'
          }
          action={
            canWrite && !search && !statusFilter && !envFilter ? (
              <button type="button" onClick={openCreateModal} className="btn-primary">
                <Plus className="h-4 w-4" /> Create Project
              </button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 mb-6">
            {projects.map((p) => (
              <div key={p._id} className="card card-hover p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <span className="inline-block font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-navy-900 text-white mb-1.5">
                        {p.key}
                      </span>
                      <Link
                        to={`/projects/${p._id}`}
                        className="block text-base font-semibold text-slate-900 hover:text-brand-600 transition-colors"
                      >
                        {p.name}
                      </Link>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <p className="text-sm text-slate-500 line-clamp-2 min-h-[40px]">
                    {p.description || 'No description provided.'}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <StatusBadge status={p.environment} />
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {p.serviceTier}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-center">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.stats?.releases ?? 0}</p>
                      <p className="text-[11px] text-slate-500">Releases</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.stats?.deployments ?? 0}</p>
                      <p className="text-[11px] text-slate-500">Deploys</p>
                    </div>
                    <div>
                      <p
                        className={`text-sm font-bold ${
                          (p.stats?.activeIncidents ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {p.stats?.activeIncidents ?? 0}
                      </p>
                      <p className="text-[11px] text-slate-500">Incidents</p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <div className="text-slate-500 truncate">
                    Owner: <span className="font-medium text-slate-700">{p.owner?.fullName}</span>
                    <span className="block text-[11px] text-slate-400">Updated {formatDate(p.updatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Link to={`/projects/${p._id}`} className="btn-secondary px-2.5 py-1 text-xs">
                      View
                    </Link>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600"
                        title="Edit project"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                    )}
                    {canDelete(p) && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(p)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete project"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        </>
      )}

      {/* Create / Edit Project Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProject ? 'Edit Project' : 'Create New Project'}
        subtitle="Define the service key, default environment, and authorized team members."
      >
        <form onSubmit={handleSave} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="label-text" htmlFor="proj-name">Project Name *</label>
              <input
                id="proj-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Payment Core API"
                className={`input-field ${fieldErrors.name ? 'input-error' : ''}`}
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
            </div>
            <div>
              <label className="label-text" htmlFor="proj-key">Unique Key *</label>
              <input
                id="proj-key"
                type="text"
                value={form.key}
                onChange={(e) => setForm((p) => ({ ...p, key: e.target.value.toUpperCase() }))}
                placeholder="PCA"
                maxLength={15}
                className={`input-field font-mono uppercase ${fieldErrors.key ? 'input-error' : ''}`}
              />
              {fieldErrors.key && <p className="mt-1 text-xs text-rose-600">{fieldErrors.key}</p>}
            </div>
          </div>

          <div>
            <label className="label-text" htmlFor="proj-desc">Description</label>
            <textarea
              id="proj-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Briefly describe the service responsibilities and consumers."
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="label-text" htmlFor="proj-env">Environment</label>
              <select
                id="proj-env"
                value={form.environment}
                onChange={(e) => setForm((p) => ({ ...p, environment: e.target.value }))}
                className="input-field"
              >
                {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="proj-status">Status</label>
              <select
                id="proj-status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="input-field"
              >
                {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="proj-tier">Service Tier</label>
              <select
                id="proj-tier"
                value={form.serviceTier}
                onChange={(e) => setForm((p) => ({ ...p, serviceTier: e.target.value }))}
                className="input-field"
              >
                {SERVICE_TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="label-text" htmlFor="proj-repo">Repository URL (optional)</label>
            <input
              id="proj-repo"
              type="url"
              value={form.repositoryUrl}
              onChange={(e) => setForm((p) => ({ ...p, repositoryUrl: e.target.value }))}
              placeholder="https://github.com/org/service-repo"
              className={`input-field ${fieldErrors.repositoryUrl ? 'input-error' : ''}`}
            />
            {fieldErrors.repositoryUrl && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.repositoryUrl}</p>
            )}
          </div>

          {assignableUsers.length > 0 && (
            <div>
              <span className="label-text">Authorized Team Members</span>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                {assignableUsers.map((u) => {
                  const checked = form.members.includes(u._id);
                  return (
                    <label
                      key={u._id}
                      className="flex items-center justify-between px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMember(u._id)}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        <span className="font-medium text-slate-800">{u.fullName}</span>
                        <span className="text-slate-400">({u.email})</span>
                      </span>
                      <StatusBadge status={u.role} />
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingProject ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete project?"
        message={`Deleting "${deleteTarget?.name}" (${deleteTarget?.key}) will permanently remove all associated releases, deployment records, and incidents.`}
        confirmLabel="Delete Project"
      />
    </div>
  );
};
