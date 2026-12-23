import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Clock, GitCommit, Loader2, Trash2 } from 'lucide-react';
import { deploymentService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, formatDateTime, formatDurationSeconds } from '../utils/formatters';
import {
  ConfirmDialog,
  ErrorAlert,
  LoadingSpinner,
  PageHeader,
  StatusBadge,
} from '../components/common';

export const DeploymentDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canWrite } = useAuth();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await deploymentService.getById(id);
      setData(res);
      setNotes(res.deployment.notes || '');
      setNextStatus(res.allowedTransitions?.[0] || '');
    } catch (err) {
      setError(extractApiError(err, 'Failed to load deployment details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!nextStatus) return;
    setUpdating(true);
    try {
      await deploymentService.updateStatus(id, { status: nextStatus, notes });
      toast.success(`Deployment transitioned to "${nextStatus}".`);
      load();
    } catch (err) {
      toast.error(extractApiError(err, 'Status transition failed.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    setUpdating(true);
    try {
      await deploymentService.remove(id);
      toast.success('Deployment deleted.');
      navigate('/deployments');
    } catch (err) {
      toast.error(extractApiError(err, 'Delete failed.'));
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage label="Loading deployment record..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;

  const { deployment, relatedIncidents, allowedTransitions } = data;

  return (
    <div>
      <PageHeader
        title={`Deployment ${deployment.version}`}
        subtitle={`${deployment.project?.name} (${deployment.project?.key}) • ${deployment.environment}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Deployments', to: '/deployments' },
          { label: deployment.version },
        ]}
        actions={
          canWrite && (
            <button type="button" onClick={() => setConfirmDelete(true)} className="btn-danger">
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <div className="card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <StatusBadge status={deployment.environment} />
            <StatusBadge status={deployment.status} />
            {deployment.commitRef && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-mono text-slate-700">
                <GitCommit className="h-3.5 w-3.5" /> {deployment.commitRef}
              </span>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Project</dt>
              <dd className="mt-1">
                <Link to={`/projects/${deployment.project?._id}`} className="font-semibold text-brand-600 hover:underline">
                  {deployment.project?.name} ({deployment.project?.key})
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Associated Release</dt>
              <dd className="mt-1">
                <Link to={`/releases/${deployment.release?._id}`} className="font-semibold text-brand-600 hover:underline">
                  {deployment.release?.title} ({deployment.version})
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Triggered By</dt>
              <dd className="mt-1 font-medium text-slate-800">{deployment.triggeredBy?.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Duration</dt>
              <dd className="mt-1 font-mono font-semibold text-slate-900 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-slate-400" />
                {formatDurationSeconds(deployment.durationSeconds)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Started At</dt>
              <dd className="mt-1 text-slate-700">{formatDateTime(deployment.startedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Completed At</dt>
              <dd className="mt-1 text-slate-700">{formatDateTime(deployment.completedAt)}</dd>
            </div>
          </dl>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Deployment Notes</h3>
            <p className="text-sm text-slate-700 whitespace-pre-line">{deployment.notes || 'No notes recorded.'}</p>
          </div>
        </div>

        {/* Transition Control Card */}
        <div className="card p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-2">Update Status</h2>
          <p className="text-xs text-slate-500 mb-4">
            Transitions are validated server-side against the deployment state machine.
          </p>

          {!canWrite ? (
            <p className="text-xs text-slate-500 rounded-lg bg-slate-50 p-3 border border-slate-200">
              Read-only access. Sign in as an Engineer or Admin to update deployment status.
            </p>
          ) : allowedTransitions.length === 0 ? (
            <p className="text-xs text-slate-500 rounded-lg bg-slate-50 p-3 border border-slate-200">
              <strong>{deployment.status}</strong> is a terminal status; no further transitions are allowed.
            </p>
          ) : (
            <form onSubmit={handleStatusUpdate} className="space-y-4">
              <div>
                <label className="label-text" htmlFor="next-status">Next Valid Status</label>
                <select
                  id="next-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="input-field"
                >
                  {allowedTransitions.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label-text" htmlFor="dep-upd-notes">Notes</label>
                <textarea
                  id="dep-upd-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={updating} className="btn-primary w-full">
                {updating && <Loader2 className="h-4 w-4 animate-spin" />}
                Transition to {nextStatus}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Linked Incidents */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <h2 className="text-sm font-semibold text-slate-900">
            Related Incidents ({relatedIncidents.length})
          </h2>
        </div>
        {relatedIncidents.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-400">No incidents linked to this deployment.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {relatedIncidents.map((inc) => (
              <Link
                key={inc._id}
                to={`/incidents/${inc._id}`}
                className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{inc.title}</p>
                  <p className="text-xs text-slate-500">Assigned: {inc.assignedEngineer?.fullName || 'Unassigned'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={inc.severity} />
                  <StatusBadge status={inc.status} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={updating}
        title="Delete deployment record?"
        message="This removes the deployment entry permanently and unlinks related incidents."
        confirmLabel="Delete"
      />
    </div>
  );
};
