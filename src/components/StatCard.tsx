import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: number | string;
  note?: string;
  accent?: 'navy' | 'royal' | 'gold' | 'neutral';
  icon?: ReactNode;
}

export function StatCard({ label, value, note, accent = 'neutral', icon }: StatCardProps) {
  const accentClasses =
    accent === 'navy'
      ? 'border-slate-200 bg-white'
      : accent === 'royal'
        ? 'border-blue-200/80 bg-white'
        : accent === 'gold'
          ? 'border-amber-200/80 bg-white'
          : 'border-slate-200 bg-white';

  return (
    <div className={`rounded-xl border p-5 ${accentClasses}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {icon && <div className="text-slate-400">{icon}</div>}
      </div>
      <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
      {note && <p className="mt-1 text-xs text-slate-500">{note}</p>}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
