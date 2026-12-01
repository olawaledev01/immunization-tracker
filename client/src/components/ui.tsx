import type { ReactNode } from 'react';
import { AlertCircle, Ban, CheckCircle2, Clock, CalendarClock, Loader2, type LucideIcon } from 'lucide-react';
import type { DoseStatus } from '../../../shared/types';

// ---------- status ----------

const STATUS: Record<DoseStatus, { label: string; icon: LucideIcon; className: string; iconClass: string }> = {
  completed: { label: 'Given', icon: CheckCircle2, className: 'bg-good-soft text-good-ink', iconClass: 'text-good' },
  overdue: { label: 'Overdue', icon: AlertCircle, className: 'bg-critical-soft text-critical-ink', iconClass: 'text-critical' },
  due: { label: 'Due soon', icon: Clock, className: 'bg-warning-soft text-warning-ink', iconClass: 'text-warning' },
  upcoming: { label: 'Upcoming', icon: CalendarClock, className: 'bg-neutral-soft text-ink-2', iconClass: 'text-neutral' },
  missed: { label: 'Missed', icon: Ban, className: 'bg-neutral-soft text-ink-2 line-through decoration-ink-3/60', iconClass: 'text-ink-3' },
};

/** Status always shows an icon and a label, so it never relies on color alone. */
export function StatusBadge({ status }: { status: DoseStatus }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${s.className}`}>
      <Icon className={`size-3.5 ${s.iconClass}`} aria-hidden />
      {s.label}
    </span>
  );
}

export function UpToDateBadge({ upToDate }: { upToDate: boolean }) {
  return upToDate ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-good-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-good-ink">
      <CheckCircle2 className="size-3.5 text-good" aria-hidden /> Up to date
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-critical-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-critical-ink">
      <AlertCircle className="size-3.5 text-critical" aria-hidden /> Behind schedule
    </span>
  );
}

// ---------- layout bits ----------

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: 'neutral' | 'good' | 'warning' | 'critical' | 'brand';
}) {
  const toneClass = {
    neutral: 'bg-neutral-soft text-ink-2',
    brand: 'bg-brand-soft text-brand',
    good: 'bg-good-soft text-good-ink',
    warning: 'bg-warning-soft text-warning-ink',
    critical: 'bg-critical-soft text-critical-ink',
  }[tone];
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-ink-2">{label}</p>
        <span className={`grid size-9 place-items-center rounded-lg ${toneClass}`}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
      </div>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/** A thin meter. The fill carries severity and the track is a lighter step. */
export function Meter({ value, label }: { value: number; label?: string }) {
  const fill = value >= 90 ? 'bg-good' : value >= 60 ? 'bg-warning' : 'bg-critical';
  return (
    <div className="flex items-center gap-2.5">
      <div
        className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-track"
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Coverage'}
      >
        <div className={`h-full rounded-full ${fill}`} style={{ width: `${value}%` }} />
      </div>
      <span className="w-9 text-right text-xs font-medium text-ink-2 tabular-nums">{value}%</span>
    </div>
  );
}

export function Avatar({ name, sex, size = 'md' }: { name: string; sex: 'female' | 'male'; size?: 'md' | 'lg' }) {
  const sizes = size === 'lg' ? 'size-16 text-xl' : 'size-9 text-xs';
  const tone = sex === 'female' ? 'bg-[#fde7f0] text-[#9c2a5a] dark:bg-[#3a1a28] dark:text-[#f39ac0]' : 'bg-brand-soft text-brand';
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-semibold ${sizes} ${tone}`} aria-hidden>
      {name}
    </span>
  );
}

// ---------- states ----------

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-24 text-sm text-ink-2" role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
      <AlertCircle className="size-8 text-critical" aria-hidden />
      <p className="font-medium text-ink">{error.message}</p>
      {onRetry && (
        <button className="btn-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <span className="mb-1 grid size-12 place-items-center rounded-full bg-surface-2 text-ink-3">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="font-medium text-ink">{title}</p>
      {children && <div className="text-sm text-ink-2">{children}</div>}
    </div>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
  className = '',
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-critical-ink">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-xs text-ink-3">{hint}</span>
      )}
    </label>
  );
}
