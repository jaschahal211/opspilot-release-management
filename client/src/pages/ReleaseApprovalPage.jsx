import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Loader2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { releaseService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, formatDate } from '../utils/formatters';
import {
  EmptyState,
  ErrorAlert,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/common';
import { ApprovalHistoryTimeline, ReadinessMeter } from '../components/domain';

export const ReleaseApprovalPage = () => {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();

  const [pending, setPending] = useState([]);
  const [recentDecided, setRecentDecided] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [decisionModal, setDecisionModal] = useState(null); // { release, type }
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pendingRes, approvedRes] = await Promise.all([
        releaseService.list({ status: 'Ready for Approval', limit: 50 }),
        releaseService.list({ status: 'Approved', limit: 10 }),
      ]);
      setPending(pendingRes.data || []);
      setRecentDecided(approvedRes.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load approval queue.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canDecide = (rel) =>
    isAdmin || (rel.project?.owner?._id || rel.project?.owner) === user?._id;

  const handleConfirmDecision = async (e) => {
    e.preventDefault();
    if (!decisionModal) return;
    if (decisionModal.type === 'reject' && comment.trim().length < 3) {
      toast.error('Rejection reason must be at least 3 characters.');
      return;
    }
    setSubmitting(true);
    try {
      if (decisionModal.type === 'approve') {
        await releaseService.approve(decisionModal.release._id, comment.trim());
        toast.success(`Approved ${decisionModal.release.version}.`);
      } else {
        await releaseService.reject(decisionModal.release._id, comment.trim());
        toast.info(`Rejected ${decisionModal.release.version} and returned to Draft.`);
      }
      setDecisionModal(null);
      setComment('');
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Approval decision failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Release Approval Queue"
        subtitle="Review 100%-ready releases awaiting formal approval or rejection."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Approval Queue' }]}
      />

      {error && <div className="mb-6"><ErrorAlert message={error} onRetry={load} /></div>}

      {loading ? (
        <LoadingSpinner label="Loading approval queue..." />
      ) : (
        <>
          <div className="mb-8">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Awaiting Decision ({pending.length})
            </h2>
            {pending.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title="Approval queue is clear"
                description="Releases appear here once all 6 mandatory readiness checks are complete and submitted."
              />
            ) : (
              <div className="space-y-4">
                {pending.map((rel) => (
                  <div key={rel._id} className="card p-6">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-navy-900 text-white">
                            {rel.project?.key} {rel.version}
                          </span>
                          <StatusBadge status={rel.status} />
                          <StatusBadge status={rel.targetEnvironment} />
                        </div>
                        <Link
                          to={`/releases/${rel._id}`}
                          className="text-lg font-semibold text-slate-900 hover:text-brand-600"
                        >
                          {rel.title}
                        </Link>
                        <p className="mt-1 text-sm text-slate-500">{rel.releaseNotes || 'No release notes.'}</p>
                        <div className="mt-3 max-w-xs">
                          <ReadinessMeter readiness={rel.readiness} showDetails />
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          Assigned: <strong className="text-slate-700">{rel.assignedEngineer?.fullName || 'Unassigned'}</strong> • Target Date: <strong className="text-slate-700">{formatDate(rel.releaseDate)}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link to={`/releases/${rel._id}`} className="btn-secondary">
                          Inspect Checklist
                        </Link>
                        {canDecide(rel) ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setComment('');
                                setDecisionModal({ release: rel, type: 'reject' });
                              }}
                              className="btn-danger"
                            >
                              <ThumbsDown className="h-4 w-4" /> Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setComment('');
                                setDecisionModal({ release: rel, type: 'approve' });
                              }}
                              className="btn-success"
                            >
                              <ThumbsUp className="h-4 w-4" /> Approve
                            </button>
                          </>
                        ) : (
                          <span className="text-xs text-slate-500 px-3 py-2 rounded-lg bg-slate-100">
                            Requires Admin or Project Owner
                          </span>
                        )}
                      </div>
                    </div>

                    {rel.approvalHistory?.length > 0 && (
                      <div className="mt-5 pt-4 border-t border-slate-100">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                          Recent Workflow History
                        </p>
                        <ApprovalHistoryTimeline history={rel.approvalHistory.slice(-2)} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Recently Approved Releases ({recentDecided.length})
            </h2>
            {recentDecided.length === 0 ? (
              <div className="card p-6 text-center text-sm text-slate-400">
                No approved releases pending deployment yet.
              </div>
            ) : (
              <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="table-header">Release</th>
                        <th className="table-header">Project</th>
                        <th className="table-header">Approved By</th>
                        <th className="table-header">Approved On</th>
                        <th className="table-header">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentDecided.map((rel) => (
                        <tr key={rel._id} className="hover:bg-slate-50">
                          <td className="table-cell">
                            <Link to={`/releases/${rel._id}`} className="font-semibold text-slate-900 hover:text-brand-600">
                              {rel.title} <span className="font-mono text-xs text-brand-600">{rel.version}</span>
                            </Link>
                          </td>
                          <td className="table-cell font-mono text-xs">{rel.project?.key}</td>
                          <td className="table-cell text-xs text-slate-700">{rel.approvedBy?.fullName || '—'}</td>
                          <td className="table-cell text-xs text-slate-500">{formatDate(rel.approvedAt)}</td>
                          <td className="table-cell"><StatusBadge status={rel.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <Modal
        isOpen={Boolean(decisionModal)}
        onClose={() => setDecisionModal(null)}
        title={decisionModal?.type === 'approve' ? 'Approve Release' : 'Reject Release'}
        subtitle={
          decisionModal
            ? `${decisionModal.release.project?.key} ${decisionModal.release.version} — ${decisionModal.release.title}`
            : ''
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmDecision} className="space-y-4">
          <div>
            <label className="label-text" htmlFor="dec-comment">
              {decisionModal?.type === 'reject' ? 'Rejection Reason *' : 'Approval Notes (optional)'}
            </label>
            <textarea
              id="dec-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="input-field"
              placeholder={
                decisionModal?.type === 'reject'
                  ? 'Provide clear feedback for the release engineer...'
                  : 'Add optional deployment window instructions...'
              }
              required={decisionModal?.type === 'reject'}
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setDecisionModal(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={decisionModal?.type === 'approve' ? 'btn-success' : 'btn-danger'}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {decisionModal?.type === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
