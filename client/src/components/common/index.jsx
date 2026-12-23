import { AlertCircle, ChevronLeft, ChevronRight, Loader2, Search, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STATUS_BADGE_MAP } from '../../utils/constants';

export const StatusBadge = ({ status, className = '' }) => {
  const style = STATUS_BADGE_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {status === 'Critical' && <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-pulse" />}
      {status === 'In Progress' && <span className="h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" />}
      {status || '—'}
    </span>
  );
};

export const PageHeader = ({ title, subtitle, actions, breadcrumbs }) => (
  <div className="mb-6">
    {breadcrumbs && breadcrumbs.length > 0 && (
      <nav className="mb-2 flex items-center gap-1.5 text-xs text-slate-500" aria-label="Breadcrumb">
        {breadcrumbs.map((crumb, idx) => (
          <span key={crumb.label} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
            {crumb.to ? (
              <Link to={crumb.to} className="hover:text-brand-600 transition-colors font-medium">
                {crumb.label}
              </Link>
            ) : (
              <span className="text-slate-700 font-medium">{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>
    )}
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  </div>
);

export const StatCard = ({ title, value, subtitle, icon: Icon, accent = 'brand', trend }) => {
  const accentMap = {
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    rose: 'bg-rose-50 text-rose-600',
    amber: 'bg-amber-50 text-amber-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    slate: 'bg-slate-100 text-slate-600',
  };
  return (
    <div className="card card-hover p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>
        {Icon && (
          <div className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${accentMap[accent] || accentMap.brand}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>{subtitle}</span>
          {trend && <span className="font-medium text-slate-700">{trend}</span>}
        </div>
      )}
    </div>
  );
};

export const SearchInput = ({ value, onChange, placeholder = 'Search...', className = '' }) => (
  <div className={`relative ${className}`}>
    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="input-field pl-9 pr-8"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
        aria-label="Clear search"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    )}
  </div>
);

export const LoadingSpinner = ({ label = 'Loading data...', fullPage = false }) => (
  <div
    className={`flex flex-col items-center justify-center gap-3 text-slate-500 ${
      fullPage ? 'min-h-[60vh]' : 'py-12'
    }`}
  >
    <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
    <span className="text-sm font-medium">{label}</span>
  </div>
);

export const ErrorAlert = ({ message, onRetry }) => (
  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-rose-800 flex items-start justify-between gap-3">
    <div className="flex items-start gap-2.5">
      <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
      <p className="text-sm font-medium">{message}</p>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="text-xs font-semibold text-rose-700 underline hover:text-rose-900 shrink-0"
      >
        Retry
      </button>
    )}
  </div>
);

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="card px-6 py-12 text-center flex flex-col items-center justify-center">
    {Icon && (
      <div className="h-12 w-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Pagination = ({ pagination, onPageChange }) => {
  if (!pagination || pagination.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = pagination;
  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/50 rounded-b-xl">
      <p className="text-xs text-slate-500">
        Showing <span className="font-semibold text-slate-700">{start}</span> to{' '}
        <span className="font-semibold text-slate-700">{end}</span> of{' '}
        <span className="font-semibold text-slate-700">{total}</span> results
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
          <ChevronLeft className="h-4 w-4" /> Prev
        </button>
        <span className="text-xs font-medium text-slate-700 px-2">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
          Next <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export const Modal = ({ isOpen, onClose, title, subtitle, children, maxWidth = 'max-w-xl' }) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm action',
  message,
  confirmLabel = 'Delete',
  loading = false,
  variant = 'danger',
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="max-w-md">
    <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
    <div className="mt-6 flex items-center justify-end gap-2.5">
      <button type="button" onClick={onClose} className="btn-secondary" disabled={loading}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={loading}
        className={variant === 'danger' ? 'btn-danger' : 'btn-primary'}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {confirmLabel}
      </button>
    </div>
  </Modal>
);
