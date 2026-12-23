import { useCallback, useEffect, useState } from 'react';
import { Trash2, Users } from 'lucide-react';
import { userService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { USER_ROLES } from '../utils/constants';
import { extractApiError, formatDate, getInitials } from '../utils/formatters';
import {
  ConfirmDialog,
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
} from '../components/common';

export const AdminUsersPage = () => {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const [updatingId, setUpdatingId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await userService.list({
        page,
        limit: 15,
        search: debouncedSearch || undefined,
        role: roleFilter || undefined,
      });
      setUsers(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleUpdate = async (target, patch) => {
    setUpdatingId(target._id);
    try {
      const updated = await userService.update(target._id, patch);
      setUsers((prev) => prev.map((u) => (u._id === target._id ? updated : u)));
      toast.success(`Updated account for ${target.fullName}.`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update user.'));
    } finally {
      setUpdatingId('');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await userService.remove(deleteTarget._id);
      toast.success(`Deleted ${deleteTarget.email}.`);
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete user.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="User Management"
        subtitle="Administrator console to manage user roles and account activation status."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'User Management' }]}
      />

      <div className="card p-4 mb-6 flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search users by name, email, or title..."
          className="flex-1"
        />
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="input-field w-auto min-w-[140px]"
        >
          <option value="">All Roles</option>
          {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={load} /></div>}

      {loading ? (
        <LoadingSpinner label="Loading user directory..." />
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No users found" description="Adjust your search or role filter." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">User</th>
                  <th className="table-header">Title</th>
                  <th className="table-header">Role</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Joined</th>
                  <th className="table-header text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u._id === currentUser?._id;
                  return (
                    <tr key={u._id} className="hover:bg-slate-50">
                      <td className="table-cell">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-navy-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                            {getInitials(u.fullName)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">
                              {u.fullName}{' '}
                              {isSelf && <span className="text-[11px] font-normal text-brand-600">(You)</span>}
                            </p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="table-cell text-xs text-slate-600">{u.title || '—'}</td>
                      <td className="table-cell">
                        <select
                          value={u.role}
                          disabled={isSelf || updatingId === u._id}
                          onChange={(e) => handleUpdate(u, { role: e.target.value })}
                          className="input-field py-1 text-xs w-auto min-w-[110px]"
                          aria-label={`Role for ${u.fullName}`}
                        >
                          {USER_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </td>
                      <td className="table-cell">
                        <StatusBadge status={u.isActive ? 'Active' : 'Archived'} />
                      </td>
                      <td className="table-cell text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="table-cell text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === u._id}
                                onClick={() => handleUpdate(u, { isActive: !u.isActive })}
                                className="btn-secondary px-2.5 py-1 text-xs"
                              >
                                {u.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete user"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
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

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete user account?"
        message={`Permanently delete "${deleteTarget?.fullName}" (${deleteTarget?.email})? Users who own projects must have ownership reassigned first.`}
        confirmLabel="Delete User"
      />
    </div>
  );
};
