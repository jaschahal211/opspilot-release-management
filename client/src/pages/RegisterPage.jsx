import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, Loader2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, extractFieldErrors } from '../utils/formatters';
import { ErrorAlert } from '../components/common';

export const RegisterPage = () => {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    title: '',
    role: 'Engineer',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const errs = {};
    if (form.fullName.trim().length < 2) errs.fullName = 'Full name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (form.password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      errs.password = 'Password must include both letters and numbers.';
    }
    if (form.password !== form.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const user = await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        title: form.title.trim(),
        role: form.role,
        password: form.password,
      });
      toast.success(`Welcome to OpsPilot, ${user.fullName}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Registration failed.'));
      setFieldErrors(extractFieldErrors(err));
    } finally {
      setSubmitting(false);
    }
  };

  const update = (key, val) => {
    setForm((p) => ({ ...p, [key]: val }));
    setFieldErrors((p) => ({ ...p, [key]: '' }));
  };

  return (
    <div className="card p-7 sm:p-8 shadow-lg">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create your account</h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Join OpsPilot as an Engineer or read-only Viewer.
        </p>
      </div>

      {error && (
        <div className="mb-5">
          <ErrorAlert message={error} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reg-name" className="label-text">
            Full Name
          </label>
          <div className="relative">
            <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-name"
              type="text"
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              placeholder="Alex Rivera"
              className={`input-field pl-9 ${fieldErrors.fullName ? 'input-error' : ''}`}
            />
          </div>
          {fieldErrors.fullName && <p className="mt-1 text-xs text-rose-600">{fieldErrors.fullName}</p>}
        </div>

        <div>
          <label htmlFor="reg-email" className="label-text">
            Work Email
          </label>
          <div className="relative">
            <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-email"
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              placeholder="alex@company.com"
              className={`input-field pl-9 ${fieldErrors.email ? 'input-error' : ''}`}
            />
          </div>
          {fieldErrors.email && <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="reg-title" className="label-text">
              Job Title
            </label>
            <div className="relative">
              <Briefcase className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reg-title"
                type="text"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                placeholder="DevOps Engineer"
                className="input-field pl-9"
              />
            </div>
          </div>
          <div>
            <label htmlFor="reg-role" className="label-text">
              Account Role
            </label>
            <select
              id="reg-role"
              value={form.role}
              onChange={(e) => update('role', e.target.value)}
              className="input-field"
            >
              <option value="Engineer">Engineer (Read &amp; Write)</option>
              <option value="Viewer">Viewer (Read-Only)</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="label-text">
            Password
          </label>
          <div className="relative">
            <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-password"
              type="password"
              value={form.password}
              onChange={(e) => update('password', e.target.value)}
              placeholder="Min. 8 chars with letters & numbers"
              className={`input-field pl-9 ${fieldErrors.password ? 'input-error' : ''}`}
            />
          </div>
          {fieldErrors.password && <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>}
        </div>

        <div>
          <label htmlFor="reg-confirm" className="label-text">
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="reg-confirm"
              type="password"
              value={form.confirmPassword}
              onChange={(e) => update('confirmPassword', e.target.value)}
              placeholder="Re-enter password"
              className={`input-field pl-9 ${fieldErrors.confirmPassword ? 'input-error' : ''}`}
            />
          </div>
          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmPassword}</p>
          )}
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-2">
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Creating account...
            </>
          ) : (
            <>
              Create Account <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <p className="mt-4 text-[11px] text-slate-400 text-center">
        Administrator accounts cannot be self-registered and must be assigned by an existing Admin.
      </p>

      <div className="mt-5 pt-5 border-t border-slate-100 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </div>
    </div>
  );
};
