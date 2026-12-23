import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { releaseService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { CHECKLIST_DESCRIPTIONS } from '../utils/constants';
import { extractApiError, formatDate, formatDateTime, formatDurationSeconds } from '../utils/formatters';
import {
  ConfirmDialog,
  ErrorAlert,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/common';
import {
  ApprovalHistoryTimeline,
  ReadinessMeter,
  ReadinessSummaryBanner,
} from '../components/domain';

export const ReleaseDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, canWrite, isAdmin } = useAuth();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingKey, setSavingKey] = useState('');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [approvalModal, setApprovalModal] = useState(null); // 'submit' | 'approve' | 'reject'
  const [comment, setComment] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadRelease = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await releaseService.getById(id);
      setData(res);
      const drafts = {};
      (res.release.checklist || []).forEach((item) => {
        drafts[item.key] = item.notes || '';
      });
      setNoteDrafts(drafts);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load release details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRelease();
  }, [loadRelease]);

  const handleToggleCheck = async (item) => {
    setSavingKey(item.key);
    try {
      const updated = await releaseService.updateChecklist(id, [
        { key: item.key, completed: !item.completed, notes: noteDrafts[item.key] ?? item.notes },
      ]);
      setData((prev) => ({ ...prev, release: updated }));
      toast.success(
        `${item.label} marked as ${!item.completed ? 'completed' : 'pending'}. Readiness: ${updated.readiness.readinessPercentage}%`
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Could not update checklist item.'));
    } finally {
      setSavingKey('');
    }
  };

  const handleSaveCheckNote = async (item) => {
    setSavingKey(item.key);
    try {
      const updated = await releaseService.updateChecklist(id, [
        { key: item.key, completed: item.completed, notes: noteDrafts[item.key] ?? '' },
      ]);
      setData((prev) => ({ ...prev, release: updated }));
      toast.success(`Saved note for "${item.label}".`);
    } catch (err) {
      toast.error(extractApiError(err, 'Could not save note.'));
    } finally {
      setSavingKey('');
    }
  };

  const handleApprovalAction = async (e) => {
    e.preventDefault();
    if (approvalModal === 'reject' && comment.trim().length < 3) {
      toast.error('Please enter a rejection reason (at least 3 characters).');
      return;
    }
    setActionLoading(true);
    try {
      let updated;
      if (approvalModal === 'submit') {
        updated = await releaseService.submitForApproval(id, comment.trim());
        toast.success('Release submitted for approval.');
      } else if (approvalModal === 'approve') {
        updated = await releaseService.approve(id, comment.trim());
        toast.success('Release approved!');
      } else if (approvalModal === 'reject') {
        updated = await releaseService.reject(id, comment.trim());
        toast.info('Release rejected and returned to Draft.');
      }
      setData((prev) => ({ ...prev, release: updated }));
      setApprovalModal(null);
      setComment('');
    } catch (err) {
      toast.error(extractApiError(err, 'Workflow action failed.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    setActionLoading(true);
    try {
      await releaseService.remove(id);
      toast.success('Release deleted.');
      navigate('/releases');
    } catch (err) {
      toast.error(extractApiError(err, 'Could not delete release.'));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage label="Loading release details..." />;
  if (error) return <ErrorAlert message={error} onRetry={loadRelease} />;

  const { release, deployments } = data;
  const isOwner = (release.project?.owner?._id || release.project?.owner) === user?._id;
  const canApprove = isAdmin || isOwner;
  const checklistLocked = !canWrite || ['Deployed', 'Rolled Back'].includes(release.status);
  const canSubmit = canWrite && ['Draft', 'Planned', 'Failed'].includes(release.status);
  const canDecide = canApprove && release.status === 'Ready for Approval';

  return (
    <div>
      <PageHeader
        title={release.title}
        subtitle={`${release.project?.name} (${release.project?.key}) • Version ${release.version}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Releases', to: '/releases' },
          { label: release.version },
        ]}
        actions={
          <>
            {canSubmit && (
              <button
                type="button"
                onClick={() => {
                  setComment('');
                  setApprovalModal('submit');
                }}
                disabled={!release.readiness?.isReadyForApproval}
                title={
                  release.readiness?.isReadyForApproval
                    ? 'Submit for approval'
                    : 'Complete all 6 checklist items first'
                }
                className="btn-primary"
              >
                <Send className="h-4 w-4" /> Submit for Approval
              </button>
            )}
            {canDecide && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setComment('');
                    setApprovalModal('reject');
                  }}
                  className="btn-danger"
                >
                  <ThumbsDown className="h-4 w-4" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComment('');
                    setApprovalModal('approve');
                  }}
                  className="btn-success"
                >
                  <ThumbsUp className="h-4 w-4" /> Approve
                </button>
              </>
            )}
            {canWrite && (
              <button type="button" onClick={() => setConfirmDelete(true)} className="btn-secondary text-rose-600 border-rose-200 hover:bg-rose-50">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </>
        }
      />

      {/* Release Summary Card */}
      <div className="card p-6 mb-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-navy-900 text-white">
                {release.version}
              </span>
              <StatusBadge status={release.status} />
              <StatusBadge status={release.targetEnvironment} />
              <StatusBadge status={release.readiness?.readinessStatus} />
            </div>
            <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
              {release.releaseNotes || 'No release notes provided.'}
            </p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-4 border-t border-slate-100">
              <div>
                <p className="text-slate-400">Project</p>
                <Link to={`/projects/${release.project?._id}`} className="font-semibold text-brand-600 hover:underline">
                  {release.project?.key}
                </Link>
              </div>
              <div>
                <p className="text-slate-400">Assigned Engineer</p>
                <p className="font-semibold text-slate-800">{release.assignedEngineer?.fullName || 'Unassigned'}</p>
              </div>
              <div>
                <p className="text-slate-400">Planned Date</p>
                <p className="font-semibold text-slate-800">{formatDate(release.releaseDate)}</p>
              </div>
              <div>
                <p className="text-slate-400">Approved By</p>
                <p className="font-semibold text-slate-800">
                  {release.approvedBy ? release.approvedBy.fullName : 'Pending'}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
              Readiness Score
            </p>
            <ReadinessMeter readiness={release.readiness} showDetails />
            <div className="mt-4 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-lg bg-white border border-slate-200 py-2.5">
                <p className="text-lg font-bold text-emerald-600">{release.readiness?.completedCount}</p>
                <p className="text-[11px] text-slate-500">Completed</p>
              </div>
              <div className="rounded-lg bg-white border border-slate-200 py-2.5">
                <p className="text-lg font-bold text-amber-600">{release.readiness?.pendingCount}</p>
                <p className="text-[11px] text-slate-500">Pending</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <ReadinessSummaryBanner readiness={release.readiness} />
      </div>

      {/* Checklist + Approval History */}
      <div className="grid gap-6 xl:grid-cols-3 mb-6">
        <div className="card p-6 xl:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-brand-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Mandatory Release Readiness Checklist
              </h2>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {checklistLocked ? 'Read-only' : 'Toggle items to recalculate dynamically'}
            </span>
          </div>

          <div className="space-y-3">
            {(release.checklist || []).map((item) => (
              <div
                key={item.key}
                className={`rounded-xl border p-4 transition-colors ${
                  item.completed
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={checklistLocked || savingKey === item.key}
                    onClick={() => handleToggleCheck(item)}
                    className={`mt-0.5 h-5 w-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                      item.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 bg-white hover:border-brand-500'
                    } ${checklistLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                    aria-label={`Mark ${item.label} as ${item.completed ? 'pending' : 'completed'}`}
                  >
                    {savingKey === item.key ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : item.completed ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : null}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={`text-sm font-semibold ${
                          item.completed ? 'text-emerald-900' : 'text-slate-900'
                        }`}
                      >
                        {item.label}
                      </p>
                      <StatusBadge status={item.completed ? 'Ready' : 'Pending'} />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {CHECKLIST_DESCRIPTIONS[item.key]}
                    </p>
                    {item.verifiedBy && (
                      <p className="text-[11px] text-emerald-700 mt-1">
                        Verified by {item.verifiedBy.fullName} on {formatDateTime(item.verifiedAt)}
                      </p>
                    )}

                    <div className="mt-2.5 flex gap-2">
                      <input
                        type="text"
                        disabled={checklistLocked}
                        value={noteDrafts[item.key] ?? ''}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [item.key]: e.target.value }))
                        }
                        placeholder="Add verification note or PR/test reference..."
                        className="input-field py-1.5 text-xs flex-1"
                      />
                      {!checklistLocked && (
                        <button
                          type="button"
                          disabled={savingKey === item.key}
                          onClick={() => handleSaveCheckNote(item)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          Save Note
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Approval History</h2>
          <ApprovalHistoryTimeline history={release.approvalHistory} />
          {!canApprove && release.status === 'Ready for Approval' && (
            <p className="mt-4 text-xs text-slate-500 rounded-lg bg-slate-50 p-3 border border-slate-200">
              Only an <strong>Admin</strong> or the <strong>Project Owner</strong> can approve or reject this release.
            </p>
          )}
        </div>
      </div>

      {/* Associated Deployments */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">Deployment History for {release.version}</h2>
          <Link to="/deployments" className="text-xs font-semibold text-brand-600 hover:underline">
            View all deployments →
          </Link>
        </div>
        {deployments.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">No deployment records logged for this release yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="table-header">Environment</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Triggered By</th>
                  <th className="table-header">Started</th>
                  <th className="table-header">Duration</th>
                  <th className="table-header text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {deployments.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50">
                    <td className="table-cell"><StatusBadge status={d.environment} /></td>
                    <td className="table-cell"><StatusBadge status={d.status} /></td>
                    <td className="table-cell text-xs text-slate-700">{d.triggeredBy?.fullName}</td>
                    <td className="table-cell text-xs text-slate-500">{formatDateTime(d.startedAt)}</td>
                    <td className="table-cell text-xs text-slate-600">{formatDurationSeconds(d.durationSeconds)}</td>
                    <td className="table-cell text-right">
                      <Link to={`/deployments/${d._id}`} className="btn-secondary px-2.5 py-1 text-xs">
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Submit / Approve / Reject Modal */}
      <Modal
        isOpen={Boolean(approvalModal)}
        onClose={() => setApprovalModal(null)}
        title={
          approvalModal === 'submit'
            ? 'Submit Release for Approval'
            : approvalModal === 'approve'
            ? 'Approve Release'
            : 'Reject Release'
        }
        subtitle={`${release.project?.key} ${release.version} — ${release.title}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleApprovalAction} className="space-y-4">
          <div>
            <label className="label-text" htmlFor="approval-comment">
              {approvalModal === 'reject' ? 'Rejection Reason *' : 'Comment (optional)'}
            </label>
            <textarea
              id="approval-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={
                approvalModal === 'reject'
                  ? 'Explain what must be addressed before re-submitting...'
                  : 'Add release sign-off context...'
              }
              className="input-field"
              required={approvalModal === 'reject'}
            />
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button type="button" onClick={() => setApprovalModal(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className={
                approvalModal === 'reject'
                  ? 'btn-danger'
                  : approvalModal === 'approve'
                  ? 'btn-success'
                  : 'btn-primary'
              }
            >
              {actionLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {approvalModal === 'submit'
                ? 'Submit'
                : approvalModal === 'approve'
                ? 'Confirm Approval'
                : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={actionLoading}
        title="Delete release?"
        message={`This permanently removes ${release.version} and any associated deployment records.`}
        confirmLabel="Delete Release"
      />
    </div>
  );
};
