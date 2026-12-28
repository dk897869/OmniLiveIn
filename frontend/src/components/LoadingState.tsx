import { Loader2 } from 'lucide-react';

export function PageLoader({ label = 'Loading OmniLiveIn...' }: { label?: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 nebula-bg px-4">
      <div className="relative flex items-center justify-center">
        <div className="w-16 h-16 rounded-full border-2 border-cyan/30 animate-radar-ping absolute" />
        <div className="w-12 h-12 rounded-2xl glass-card-purple flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-cyan animate-spin" />
        </div>
      </div>
      <p className="text-sm text-muted font-medium">{label}</p>
    </div>
  );
}

export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div className={`rounded-2xl bg-surface/60 border border-white/5 animate-pulse p-5 ${className}`}>
      <div className="h-4 w-1/3 bg-white/10 rounded mb-3" />
      <div className="h-8 w-2/3 bg-white/10 rounded mb-2" />
      <div className="h-3 w-1/2 bg-white/5 rounded" />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="glass-card-blue rounded-2xl p-8 text-center flex flex-col items-center gap-3">
      <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-cyan">
        {icon}
      </div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      <p className="text-sm text-muted max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
