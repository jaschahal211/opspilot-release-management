import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { Outlet } from 'react-router-dom';

const highlights = [
  'Dynamic 6-point release readiness checklists & approval gates',
  'Validated deployment lifecycles with automatic duration tracking',
  'Structured incident investigation, severity tracking & MTTR analytics',
  'Immutable audit logs and role-based access control (Admin / Engineer / Viewer)',
];

export const AuthLayout = () => (
  <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
    {/* Left brand panel */}
    <div className="hidden lg:flex flex-col justify-between bg-navy-900 text-white p-12 relative overflow-hidden">
      <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-600/20 blur-3xl pointer-events-none" />
      <div className="absolute -left-24 -bottom-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

      <div className="relative z-10 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-brand-600 flex items-center justify-center shadow-lg">
          <ShieldCheck className="h-6 w-6 text-white" />
        </div>
        <div>
          <p className="text-xl font-bold tracking-tight leading-none">OpsPilot</p>
          <p className="text-xs text-slate-400 mt-1">Release Management &amp; Incident Intelligence</p>
        </div>
      </div>

      <div className="relative z-10 max-w-md">
        <h2 className="text-3xl font-bold tracking-tight leading-tight">
          Ship releases with verified readiness and full accountability.
        </h2>
        <p className="mt-4 text-sm text-slate-300 leading-relaxed">
          A centralized engineering operations platform built on the MERN stack to plan releases,
          verify readiness, log deployments, manage incidents, and analyze operational reliability.
        </p>
        <ul className="mt-8 space-y-3.5">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-slate-200">
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 text-xs text-slate-400">
        OpsPilot records user-entered operational data in MongoDB. It does not execute live cloud deployments.
      </div>
    </div>

    {/* Right form panel */}
    <div className="flex items-center justify-center p-6 sm:p-10">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2.5 mb-8 lg:hidden">
          <div className="h-9 w-9 rounded-lg bg-brand-600 flex items-center justify-center">
            <ShieldCheck className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-900 leading-none">OpsPilot</p>
            <p className="text-[11px] text-slate-500">Release &amp; Incident Intelligence</p>
          </div>
        </div>
        <Outlet />
      </div>
    </div>
  </div>
);
