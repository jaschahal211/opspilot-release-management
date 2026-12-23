import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckSquare,
  ClipboardCheck,
  FolderKanban,
  LayoutDashboard,
  Rocket,
  Server,
  ShieldCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const navSections = [
  {
    title: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/analytics', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/projects', label: 'Projects', icon: FolderKanban },
      { to: '/releases', label: 'Releases', icon: Rocket },
      { to: '/readiness', label: 'Readiness Checks', icon: CheckSquare },
      { to: '/approvals', label: 'Approval Queue', icon: ClipboardCheck },
      { to: '/deployments', label: 'Deployments', icon: Server },
      { to: '/incidents', label: 'Incidents', icon: AlertTriangle },
    ],
  },
  {
    title: 'Governance',
    items: [
      { to: '/audit-logs', label: 'Audit Logs', icon: Activity, roles: ['Admin', 'Engineer'] },
      { to: '/users', label: 'User Management', icon: Users, roles: ['Admin'] },
      { to: '/profile', label: 'My Profile', icon: UserCircle },
    ],
  },
];

export const Sidebar = ({ open, onClose }) => {
  const { user } = useAuth();

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-navy-900 text-slate-300 transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between px-5 border-b border-white/10">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-white leading-none">OpsPilot</p>
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 mt-1">
                Release Intelligence
              </p>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {navSections.map((section) => {
            const visibleItems = section.items.filter(
              (item) => !item.roles || item.roles.includes(user?.role)
            );
            if (!visibleItems.length) return null;
            return (
              <div key={section.title}>
                <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                  {section.title}
                </p>
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={onClose}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                            isActive
                              ? 'bg-brand-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom Honest Platform Badge */}
        <div className="p-4 border-t border-white/10">
          <div className="rounded-lg bg-navy-800/90 px-3 py-2.5 border border-white/5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium text-slate-200">MongoDB-Backed Records</span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              Tracks user-entered releases, deployments, and incident data.
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};
