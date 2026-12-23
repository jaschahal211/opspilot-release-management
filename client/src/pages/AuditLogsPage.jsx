import { useCallback, useEffect, useState } from 'react';
import { Activity, ShieldCheck } from 'lucide-react';
import { auditService } from '../services';
import { useDebounce } from '../hooks/useDebounce';
import { AUDIT_ENTITY_TYPES } from '../utils/constants';
import { extractApiError, formatDateTime } from '../utils/formatters';
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
} from '../components/common';

export const AuditLogsPage = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [entityFilter, setEntityFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditService.list({
        page,
        limit: 15,
        search: debouncedSearch || undefined,
        entityType: entityFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setLogs(res.data || []);
      setPagination(res.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, entityFilter, startDate, endDate]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable activity history recording authentication, CRUD, approval, deployment, and incident operations."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Audit Logs' }]}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" /> Immutable Read-Only Ledger
          </span>
        }
      />

      <div className="card p-4 mb-6 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search description, email, or ID..."
        />
        <select
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          className="input-field"
        >
          <option value="">All Entity Types</option>
          {AUDIT_ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          className="input-field"
          aria-label="Start date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          className="input-field"
          aria-label="End date"
        />
      </div>

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={load} /></div>}

      {loading ? (
        <LoadingSpinner label="Loading audit trail..." />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No audit events found"
          description="Operational activity will appear here automatically as users interact with OpsPilot."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Timestamp</th>
                  <th className="table-header">Actor</th>
                  <th className="table-header">Action</th>
                  <th className="table-header">Entity</th>
                  <th className="table-header">Description</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50">
                    <td className="table-cell text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="table-cell">
                      <p className="text-xs font-semibold text-slate-900">
                        {log.user?.fullName || 'System'}
                      </p>
                      <p className="text-[11px] text-slate-500">{log.userEmail}</p>
                    </td>
                    <td className="table-cell">
                      <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                        {log.action}
                      </span>
                    </td>
                    <td className="table-cell whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={log.entityType} />
                        {log.project?.key && (
                          <span className="font-mono text-[11px] text-slate-500">{log.project.key}</span>
                        )}
                      </div>
                    </td>
                    <td className="table-cell text-xs text-slate-700 max-w-md">{log.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
};
