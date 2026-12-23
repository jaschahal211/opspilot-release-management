import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export const NotFoundPage = () => (
  <div className="min-h-[65vh] flex flex-col items-center justify-center text-center px-6">
    <div className="h-16 w-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mb-4">
      <Compass className="h-8 w-8" />
    </div>
    <h1 className="text-3xl font-bold text-slate-900">404 — Page Not Found</h1>
    <p className="mt-2 text-sm text-slate-500 max-w-md">
      The requested route does not exist or you may not have permission to view it.
    </p>
    <Link to="/dashboard" className="btn-primary mt-6">
      <ArrowLeft className="h-4 w-4" /> Back to Dashboard
    </Link>
  </div>
);
