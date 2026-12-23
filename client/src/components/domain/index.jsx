import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { StatusBadge } from '../common';

export const ReadinessMeter = ({ readiness, showDetails = false }) => {
  const pct = readiness?.readinessPercentage ?? 0;
  const completed = readiness?.completedCount ?? 0;
  const total = readiness?.totalCount ?? 6;
  const status = readiness?.readinessStatus || 'Not Started';

  const barColor =
    pct === 100 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : pct > 0 ? 'bg-brand-500' : 'bg-slate-300';

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-900">{pct.toFixed(pct % 1 === 0 ? 0 : 2)}%</span>
          <span className="text-xs text-slate-500">
            ({completed}/{total} checks)
          </span>
        </div>
        {showDetails && <StatusBadge status={status} />}
      </div>
      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
    </div>
  );
};

export const ReadinessSummaryBanner = ({ readiness }) => {
  if (!readiness) return null;
  if (readiness.isReadyForApproval) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start gap-3">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-emerald-900">
            Release is ready for approval (100%)
          </p>
          <p className="text-xs text-emerald-700 mt-0.5">
            All {readiness.totalCount} mandatory pre-release checks have been completed and verified.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
      <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-amber-900">
          Approval blocked until readiness reaches 100% ({readiness.pendingCount} pending)
        </p>
        <p className="text-xs text-amber-800 mt-0.5">
          Missing: {readiness.missingRequirements?.join(' • ')}
        </p>
      </div>
    </div>
  );
};

export const ApprovalHistoryTimeline = ({ history = [] }) => {
  if (!history.length) {
    return (
      <div className="text-sm text-slate-500 py-4 flex items-center gap-2">
        <Clock className="h-4 w-4 text-slate-400" />
        No approval actions recorded yet.
      </div>
    );
  }
  return (
    <ol className="relative border-l border-slate-200 ml-2.5 space-y-5">
      {[...history].reverse().map((entry, idx) => {
        const dotColor =
          entry.action === 'Approved'
            ? 'bg-emerald-500'
            : entry.action === 'Rejected'
            ? 'bg-rose-500'
            : entry.action === 'Submitted'
            ? 'bg-amber-500'
            : 'bg-slate-400';
        return (
          <li key={`${entry.timestamp}-${idx}`} className="ml-5">
            <span
              className={`absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${dotColor}`}
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">{entry.action}</span>
              <span className="text-xs text-slate-500">
                by {entry.by?.fullName || 'Unknown'} ({entry.by?.role || 'User'})
              </span>
              <span className="text-xs text-slate-400">
                • {new Date(entry.timestamp).toLocaleString()}
              </span>
            </div>
            {entry.comment && <p className="mt-1 text-sm text-slate-600">{entry.comment}</p>}
            <p className="mt-0.5 text-[11px] text-slate-400">
              Readiness at action: {entry.readinessPercentageAtAction ?? 0}%
            </p>
          </li>
        );
      })}
    </ol>
  );
};
