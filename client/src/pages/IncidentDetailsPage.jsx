import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Loader2, MessageSquarePlus, Trash2 } from 'lucide-react';
import { incidentService, userService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants';
import {
  extractApiError,
  formatDateTime,
  formatResolutionMinutes,
} from '../utils/formatters';
import {
  ConfirmDialog,
  ErrorAlert,
  LoadingSpinner,
  Modal,
  PageHeader,
  StatusBadge,
} from '../components/common';

export const IncidentDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { canWrite } = useAuth();
  const { toast } = useToast();

  const [incident, setIncident] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [metaForm, setMetaForm] = useState({ severity: '', status: '', assignedEngineer: '' });
  const [savingMeta, setSavingMeta] = useState(false);

  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await incidentService.getById(id);
      setIncident(res.incident);
      setMetaForm({
        severity: res.incident.severity,
        status: res.incident.status,
        assignedEngineer: res.incident.assignedEngineer?._id || '',
      });
      setResolutionNotes(res.incident.resolutionNotes || '');
    } catch (err) {
      setError(extractApiError(err, 'Failed to load incident details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
    userService.getAssignable().then((u) => setUsers(u || [])).catch(() => {});
  }, [load]);

  const handleUpdateMeta = async (e) => {
    e.preventDefault();
    setSavingMeta(true);
    try {
      const updated = await incidentService.update(id, {
        severity: metaForm.severity,
        status: metaForm.status,
        assignedEngineer: metaForm.assignedEngineer || null,
      });
      setIncident(updated);
      toast.success('Incident updated.');
    } catch (err) {
      toast.error(extractApiError(err, 'Update failed.'));
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (noteText.trim().length < 2) return;
    setAddingNote(true);
    try {
      const updated = await incidentService.addNote(id, noteText.trim());
      setIncident(updated);
      setMetaForm((p) => ({ ...p, status: updated.status }));
      setNoteText('');
      toast.success('Investigation note added.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to add note.'));
    } finally {
      setAddingNote(false);
    }
  };

  const handleResolve = async (e) => {
    e.preventDefault();
    if (resolutionNotes.trim().length < 5) {
      toast.error('Please enter resolution notes (at least 5 characters).');
      return;
    }
    setResolving(true);
    try {
      const updated = await incidentService.resolve(id, resolutionNotes.trim());
      setIncident(updated);
      setMetaForm((p) => ({ ...p, status: updated.status }));
      setResolveOpen(false);
      toast.success('Incident resolved and resolution time calculated!');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to resolve incident.'));
    } finally {
      setResolving(false);
    }
  };

  const handleDelete = async () => {
    setResolving(true);
    try {
      await incidentService.remove(id);
      toast.success('Incident deleted.');
      navigate('/incidents');
    } catch (err) {
      toast.error(extractApiError(err, 'Delete failed.'));
    } finally {
      setResolving(false);
    }
  };

  if (loading) return <LoadingSpinner fullPage label="Loading incident..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;

  const isResolved = ['Resolved', 'Closed'].includes(incident.status);

  return (
    <div>
      <PageHeader
        title={incident.title}
        subtitle={`${incident.project?.name} (${incident.project?.key}) • Reported ${formatDateTime(incident.reportedAt)}`}
        breadcrumbs={[
          { label: 'Dashboard', to: '/dashboard' },
          { label: 'Incidents', to: '/incidents' },
          { label: 'Details' },
        ]}
        actions={
          canWrite && (
            <>
              {!isResolved && (
                <button
                  type="button"
                  onClick={() => setResolveOpen(true)}
                  className="btn-success"
                >
                  <CheckCircle2 className="h-4 w-4" /> Resolve Incident
                </button>
              )}
              <button type="button" onClick={() => setConfirmDelete(true)} className="btn-secondary text-rose-600 border-rose-200 hover:bg-rose-50">
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )
        }
      />

      {incident.severity === 'Critical' && !isResolved && (
        <div className="mb-6 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          Critical Incident — Active investigation required. Resolution time is accruing since{' '}
          {formatDateTime(incident.reportedAt)}.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3 mb-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <StatusBadge status={incident.severity} />
              <StatusBadge status={incident.status} />
              {incident.resolutionTimeMinutes !== null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  <Clock className="h-3.5 w-3.5" />
                  Resolved in {formatResolutionMinutes(incident.resolutionTimeMinutes)}
                </span>
              )}
            </div>

            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
              Description
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {incident.description}
            </p>

            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-slate-400">Reported By</p>
                <p className="font-semibold text-slate-800 mt-0.5">{incident.reportedBy?.fullName}</p>
              </div>
              <div>
                <p className="text-slate-400">Related Deployment</p>
                {incident.relatedDeployment ? (
                  <Link
                    to={`/deployments/${incident.relatedDeployment._id}`}
                    className="font-mono font-semibold text-brand-600 hover:underline mt-0.5 inline-block"
                  >
                    {incident.relatedDeployment.version} ({incident.relatedDeployment.environment})
                  </Link>
                ) : (
                  <p className="text-slate-500 mt-0.5">None linked</p>
                )}
              </div>
              <div>
                <p className="text-slate-400">Resolved At</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {incident.resolvedAt ? formatDateTime(incident.resolvedAt) : 'Not resolved yet'}
                </p>
              </div>
            </div>

            {incident.resolutionNotes && (
              <div className="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 mb-1">
                  Resolution Summary
                </p>
                <p className="text-sm text-emerald-900 whitespace-pre-line">{incident.resolutionNotes}</p>
              </div>
            )}
          </div>

          {/* Investigation Notes */}
          <div className="card p-6">
            <h2 className="text-base font-semibold text-slate-900 mb-4">
              Investigation Notes ({incident.investigationNotes?.length || 0})
            </h2>

            {incident.investigationNotes?.length === 0 ? (
              <p className="text-sm text-slate-400 mb-4">No investigation updates posted yet.</p>
            ) : (
              <div className="space-y-3 mb-5">
                {incident.investigationNotes.map((n) => (
                  <div key={n._id} className="rounded-lg bg-slate-50 border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-semibold text-slate-900">
                        {n.author?.fullName || 'Engineer'}
                      </span>
                      <span className="text-slate-400">{formatDateTime(n.createdAt)}</span>
                    </div>
                    <p className="text-sm text-slate-700 whitespace-pre-line">{n.note}</p>
                  </div>
                ))}
              </div>
            )}

            {canWrite && (
              <form onSubmit={handleAddNote} className="space-y-3 pt-4 border-t border-slate-100">
                <label className="label-text" htmlFor="inv-note">Add Investigation Update</label>
                <textarea
                  id="inv-note"
                  rows={3}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Share root-cause findings, mitigation steps, or monitoring observations..."
                  className="input-field"
                />
                <button type="submit" disabled={addingNote || noteText.trim().length < 2} className="btn-primary">
                  {addingNote ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquarePlus className="h-4 w-4" />}
                  Post Note
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Triage Controls */}
        <div className="card p-6 h-fit">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Incident Controls</h2>
          <form onSubmit={handleUpdateMeta} className="space-y-4">
            <div>
              <label className="label-text" htmlFor="ctrl-sev">Severity</label>
              <select
                id="ctrl-sev"
                disabled={!canWrite}
                value={metaForm.severity}
                onChange={(e) => setMetaForm((p) => ({ ...p, severity: e.target.value }))}
                className="input-field"
              >
                {INCIDENT_SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="ctrl-status">Status</label>
              <select
                id="ctrl-status"
                disabled={!canWrite}
                value={metaForm.status}
                onChange={(e) => setMetaForm((p) => ({ ...p, status: e.target.value }))}
                className="input-field"
              >
                {INCIDENT_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label-text" htmlFor="ctrl-eng">Assigned Engineer</label>
              <select
                id="ctrl-eng"
                disabled={!canWrite}
                value={metaForm.assignedEngineer}
                onChange={(e) => setMetaForm((p) => ({ ...p, assignedEngineer: e.target.value }))}
                className="input-field"
              >
                <option value="">Unassigned</option>
                {users.map((u) => <option key={u._id} value={u._id}>{u.fullName}</option>)}
              </select>
            </div>

            {canWrite && (
              <button type="submit" disabled={savingMeta} className="btn-primary w-full">
                {savingMeta && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Resolve Modal */}
      <Modal
        isOpen={resolveOpen}
        onClose={() => setResolveOpen(false)}
        title="Resolve Incident"
        subtitle="Document the root cause and fix to complete incident resolution and calculate MTTR."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleResolve} className="space-y-4">
          <div>
            <label className="label-text" htmlFor="res-notes">Resolution Notes *</label>
            <textarea
              id="res-notes"
              rows={4}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="Explain what resolved the incident and any preventive follow-up..."
              className="input-field"
              required
            />
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => setResolveOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={resolving} className="btn-success">
              {resolving && <Loader2 className="h-4 w-4 animate-spin" />}
              Mark Resolved
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
        loading={resolving}
        title="Delete incident?"
        message="This permanently removes the incident and all investigation notes."
        confirmLabel="Delete Incident"
      />
    </div>
  );
};
