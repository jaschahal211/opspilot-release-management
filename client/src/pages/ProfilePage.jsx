import { useState } from 'react';
import { KeyRound, Loader2, Save, ShieldCheck } from 'lucide-react';
import { authService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError, formatDate, getInitials } from '../utils/formatters';
import { PageHeader, StatusBadge } from '../components/common';

export const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    title: user?.title || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileForm.fullName.trim().length < 2) {
      toast.error('Full name must be at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        fullName: profileForm.fullName.trim(),
        title: profileForm.title.trim(),
      });
      updateUser(updated);
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to change password.'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="My Profile"
        subtitle="Manage your account details, role visibility, and security credentials."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'My Profile' }]}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Identity Summary */}
        <div className="card p-6 h-fit">
          <div className="flex flex-col items-center text-center">
            <div className="h-20 w-20 rounded-full bg-navy-900 text-white text-2xl font-bold flex items-center justify-center mb-4">
              {getInitials(user?.fullName)}
            </div>
            <h2 className="text-lg font-bold text-slate-900">{user?.fullName}</h2>
            <p className="text-sm text-slate-500">{user?.title || 'Team Member'}</p>
            <p className="text-xs text-slate-400 mt-1">{user?.email}</p>
            <div className="mt-3">
              <StatusBadge status={user?.role} />
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Account Status</span>
              <span className="font-semibold text-emerald-700">Active</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Member Since</span>
              <span className="font-medium text-slate-800">{formatDate(user?.createdAt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Last Login</span>
              <span className="font-medium text-slate-800">{formatDate(user?.lastLoginAt)}</span>
            </div>
          </div>

          <div className="mt-5 rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 text-brand-600 shrink-0 mt-0.5" />
            <span>
              {user?.role === 'Admin' && 'Full administrative access to users, projects, approvals, and audit logs.'}
              {user?.role === 'Engineer' && 'Can create and manage authorized projects, releases, deployments, and incidents.'}
              {user?.role === 'Viewer' && 'Read-only access to operational dashboards, projects, releases, and reports.'}
            </span>
          </div>
        </div>

        {/* Forms */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4">Profile Information</h3>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text" htmlFor="prof-name">Full Name</label>
                  <input
                    id="prof-name"
                    type="text"
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="prof-title">Job Title</label>
                  <input
                    id="prof-title"
                    type="text"
                    value={profileForm.title}
                    onChange={(e) => setProfileForm((p) => ({ ...p, title: e.target.value }))}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="label-text" htmlFor="prof-email">Email Address</label>
                <input
                  id="prof-email"
                  type="email"
                  value={user?.email || ''}
                  disabled
                  className="input-field"
                />
              </div>
              <button type="submit" disabled={savingProfile} className="btn-primary">
                {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Profile
              </button>
            </form>
          </div>

          <div className="card p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-slate-400" /> Change Password
            </h3>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="label-text" htmlFor="pwd-curr">Current Password</label>
                <input
                  id="pwd-curr"
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="input-field"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text" htmlFor="pwd-new">New Password</label>
                  <input
                    id="pwd-new"
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                    placeholder="Min. 8 chars, letters & numbers"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text" htmlFor="pwd-confirm">Confirm New Password</label>
                  <input
                    id="pwd-confirm"
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                    className="input-field"
                  />
                </div>
              </div>
              <button type="submit" disabled={savingPassword} className="btn-secondary">
                {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
                Update Password
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
