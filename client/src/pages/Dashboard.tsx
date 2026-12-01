import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, PartyPopper, Phone, ShieldCheck, Syringe, Users } from 'lucide-react';
import { api } from '../api';
import { useAsync } from '../lib/useAsync';
import { formatDate, formatRelative } from '../lib/format';
import { CoverageChart } from '../components/CoverageChart';
import { DoseFormModal, type DoseTarget } from '../components/DoseFormModal';
import { EmptyState, ErrorState, Loading, PageHeader, StatCard, StatusBadge } from '../components/ui';
import type { WorklistItem } from '../../../shared/types';

export function Dashboard() {
  const { data, error, loading, reload } = useAsync(() => api.dashboard(), []);
  const [tab, setTab] = useState<'overdue' | 'due'>('overdue');
  const [doseTarget, setDoseTarget] = useState<DoseTarget | null>(null);

  const rows = useMemo(() => data?.worklist.filter((w) => w.status === tab) ?? [], [data, tab]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { totals } = data;
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  // Look the patient's DOB up for the dose form's min date. The server checks it again anyway.
  const openDose = (w: WorklistItem) =>
    setDoseTarget({ patientId: w.patientId, patientName: w.patientName, patientDob: '', vaccineId: w.vaccineId, dueDate: w.dueDate });

  return (
    <>
      <PageHeader title="Dashboard" subtitle={today} />

      <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${loading ? 'opacity-70' : ''}`}>
        <StatCard
          label="Registered children"
          value={totals.patients}
          icon={Users}
          tone="brand"
          hint={`${totals.upToDate} up to date (${totals.patients ? Math.round((totals.upToDate / totals.patients) * 100) : 0}%)`}
        />
        <StatCard
          label="Overall coverage"
          value={`${totals.coverage}%`}
          icon={ShieldCheck}
          tone={totals.coverage >= 90 ? 'good' : totals.coverage >= 60 ? 'warning' : 'critical'}
          hint="Of doses due to date"
        />
        <StatCard label="Overdue doses" value={totals.overdueDoses} icon={AlertTriangle} tone="critical" hint="Need follow-up" />
        <StatCard
          label="Doses this month"
          value={totals.dosesThisMonth}
          icon={Syringe}
          tone="neutral"
          hint={`${totals.dosesGiven.toLocaleString()} given in total`}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <section className="card min-w-0 overflow-hidden xl:col-span-3" aria-labelledby="worklist-title">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 id="worklist-title" className="font-semibold text-ink">
                Follow-up worklist
              </h2>
              <p className="text-sm text-ink-2">Children to call or see at the next clinic</p>
            </div>
            <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line p-0.5" role="tablist">
              {(
                [
                  ['overdue', 'Overdue', totals.overdueDoses],
                  ['due', 'Due in 14 days', totals.dueSoonDoses],
                ] as const
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => setTab(key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                    tab === key ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink'
                  }`}
                >
                  {key === 'overdue' ? <AlertTriangle className="size-3.5" /> : <CalendarClock className="size-3.5" />}
                  {label}
                  <span className="rounded-full bg-surface px-1.5 text-[11px] tabular-nums ring-1 ring-line">{count}</span>
                </button>
              ))}
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState icon={PartyPopper} title={tab === 'overdue' ? 'No overdue doses' : 'Nothing due in the next two weeks'}>
              Every child is on track.
            </EmptyState>
          ) : (
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 z-[1] bg-surface shadow-[0_1px_0_var(--line)]">
                  <tr>
                    <th className="th">Child</th>
                    <th className="th">Vaccine</th>
                    <th className="th hidden sm:table-cell">Due</th>
                    <th className="th hidden md:table-cell">Contact</th>
                    <th className="th">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((w) => (
                    <tr key={`${w.patientId}-${w.vaccineId}`} className="hover:bg-surface-2/60">
                      <td className="td">
                        <Link to={`/patients/${w.patientId}`} className="font-medium text-ink hover:text-brand hover:underline">
                          {w.patientName}
                        </Link>
                      </td>
                      <td className="td">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-ink">{w.vaccineName}</span>
                          <span className="sm:hidden">
                            <StatusBadge status={w.status} />
                          </span>
                        </div>
                      </td>
                      <td className="td hidden sm:table-cell">
                        <p className={`whitespace-nowrap ${w.status === 'overdue' ? 'font-medium text-critical-ink' : 'text-ink'}`}>{formatRelative(w.daysUntilDue)}</p>
                        <p className="text-xs text-ink-3">{formatDate(w.dueDate)}</p>
                      </td>
                      <td className="td hidden md:table-cell">
                        {w.phone ? (
                          <a href={`tel:${w.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-2 hover:text-brand">
                            <Phone className="size-3.5" aria-hidden />
                            <span className="tabular-nums">{w.phone}</span>
                          </a>
                        ) : (
                          <span className="text-ink-3">No phone</span>
                        )}
                        {w.guardianName && <p className="text-xs text-ink-3">{w.guardianName}</p>}
                      </td>
                      <td className="td text-right">
                        <button className="btn-secondary btn-sm" onClick={() => openDose(w)}>
                          <Syringe className="size-3.5" aria-hidden /> Record
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="min-w-0 xl:col-span-2">
          <CoverageChart data={data.coverageByVaccine} />
        </div>
      </div>

      <DoseFormModal
        target={doseTarget}
        onClose={() => setDoseTarget(null)}
        onSaved={() => {
          setDoseTarget(null);
          reload();
        }}
      />
    </>
  );
}
