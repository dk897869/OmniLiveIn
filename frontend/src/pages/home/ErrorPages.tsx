import { Link } from 'react-router-dom';
import { Compass, Lock, Wrench } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="min-h-screen nebula-bg flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4">
        <Compass className="w-12 h-12 text-cyan mx-auto" />
        <h1 className="text-5xl font-extrabold text-white">404</h1>
        <p className="text-sm text-muted">The page you are looking for does not exist.</p>
        <Link to="/" className="btn-blue-gradient w-full">
          Return Home
        </Link>
      </div>
    </div>
  );
}

export function UnauthorizedPage() {
  return (
    <div className="min-h-screen nebula-bg flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4">
        <Lock className="w-12 h-12 text-danger mx-auto" />
        <h1 className="text-2xl font-extrabold text-white">Access Denied</h1>
        <p className="text-sm text-muted">
          You do not have permission to view this page.
        </p>
        <Link to="/dashboard" className="btn-glass w-full">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}

export function MaintenancePage() {
  return (
    <div className="min-h-screen nebula-bg flex items-center justify-center p-4">
      <div className="glass-card-purple rounded-3xl p-8 max-w-md w-full text-center space-y-4">
        <Wrench className="w-12 h-12 text-amber-300 mx-auto" />
        <h1 className="text-2xl font-extrabold text-white">Scheduled Maintenance</h1>
        <p className="text-sm text-muted">
          OmniLiveIn is briefly upgrading services. Please check back shortly.
        </p>
      </div>
    </div>
  );
}
