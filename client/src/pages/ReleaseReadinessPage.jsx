import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, CheckSquare, Clock, ShieldAlert } from 'lucide-react';
import { releaseService } from '../services';
import { extractApiError, formatDate } from '../utils/formatters';
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  StatCard,
  StatusBadge,
} from '../components/common';
import { ReadinessMeter } from '../components/domain';

export const ReleaseReadinessPage = () => {
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await releaseService.list({ limit: 100 });
      setReleases(res.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load release readiness board.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = filter
    ? releases.filter((r) => r.readiness?.readinessStatus === filter)
    : releases;

  const readyCount = releases.filter((r) => r.readiness?.readinessStatus === 'Ready').length;
  const inProgressCount = releases.filter((r) => r.readiness?.readinessStatus === 'In Progress').length;
  const notStartedCount = releases.filter((r) => r.readiness?.readinessStatus === 'Not Started').length;

  return (
    <div>
      <PageHeader
        title="Release Readiness Overview"
        subtitle="Track completion of all 6 mandatory pre-release checks before approval submission."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Readiness Checks' }]}
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <StatCard
          title="Ready (100%)"
          value={readyCount}
          subtitle="All 6 mandatory checks complete"
          icon={CheckCircle2}
          accent="emerald"
        />
        <StatCard
          title="In Progress"
          value={inProgressCount}
          subtitle="Missing 1 to 5 checks"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Not Started (0%)"
          value={notStartedCount}
          subtitle="Checklist verification pending"
          icon={ShieldAlert}
          accent="rose"
        />
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {['', 'Ready', 'In Progress', 'Not Started'].map((opt) => (
          <button
            key={opt || 'all'}
            type="button"
            onClick={() => setFilter(opt)}
            className={filter === opt ? 'btn-primary py-1.5 text-xs' : 'btn-secondary py-1.5 text-xs'}
          >
            {opt || 'All Releases'}
          </button>
        ))}
      </div>

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={load} /></div>}

      {loading ? (
        <LoadingSpinner label="Evaluating readiness checks..." />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No releases match this readiness state"
          description="Select another readiness filter or create a new release."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((rel) => (
            <div key={rel._id} className="card card-hover p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-brand-600">
                      {rel.project?.key} {rel.version}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">{rel.title}</h3>
                  </div>
                  <StatusBadge status={rel.status} />
                </div>

                <div className="mt-3">
                  <ReadinessMeter readiness={rel.readiness} showDetails />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-1.5">
                  {(rel.checklist || []).map((item) => (
                    <div
                      key={item.key}
                      className={`flex items-center gap-1.5 text-[11px] rounded-md px-2 py-1 ${
                        item.completed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          item.completed ? 'text-emerald-600' : 'text-slate-300'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Target: {formatDate(rel.releaseDate)}</span>
                <Link to={`/releases/${rel._id}`} className="btn-primary py-1.5 px-3 text-xs">
                  Open Checklist →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
