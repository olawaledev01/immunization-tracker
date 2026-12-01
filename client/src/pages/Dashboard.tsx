import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, Download, MessageSquareText, PartyPopper, Phone, ShieldCheck, Syringe, Users } from 'lucide-react';
import { api } from '../api';
import { useAsync } from '../lib/useAsync';
import { formatDate, formatRelative } from '../lib/format';
import { CoverageChart } from '../components/CoverageChart';
import { DoseFormModal, type DoseTarget } from '../components/DoseFormModal';
import { ReminderModal } from '../components/ReminderModal';
import { downloadCsv } from '../lib/download';
import { groupByPatient } from '../../../shared/reminder';
import { EmptyState, ErrorState, Loading, PageHeader, StatCard, StatusBadge } from '../components/ui';
import type { WorklistItem } from '../../../shared/types';

export function Dashboard() {
  const { data, error, loading, reload } = useAsync(() => api.dashboard(), []);
  const [tab, setTab] = useState<'overdue' | 'due'>('overdue');
  const [doseTarget, setDoseTarget] = useState<DoseTarget | null>(null);
  const [reminderItems, setReminderItems] = useState<WorklistItem[] | null>(null);
  const byPatient = useMemo(() => groupByPatient(data?.worklist ?? []), [data]);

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
      <PageHeader
        title="Dashboard"
        subtitle={today}
        actions={
          <button className="btn-secondary" onClick={() => exportWorklist(data.worklist)} disabled={data.worklist.length === 0}>
            <Download className="size-4" aria-hidden /> Export worklist
          </button>
        }
      />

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
                    <th className="th px-3">Child</th>
                    <th className="th px-3">Vaccine</th>
                    <th className="th px-3 hidden sm:table-cell">Due</th>
                    <th className="th px-3 hidden md:table-cell">Contact</th>
                    <th className="th px-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((w) => (
                    <tr key={`${w.patientId}-${w.vaccineId}`} className="hover:bg-surface-2/60">
                      <td className="td px-3">
                        <Link to={`/patients/${w.patientId}`} className="font-medium text-ink hover:text-brand hover:underline">
                          {w.patientName}
                        </Link>
                      </td>
                      <td className="td px-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-ink">{w.vaccineName}</span>
                          <span className="sm:hidden">
                            <StatusBadge status={w.status} />
                          </span>
                        </div>
                      </td>
                      <td className="td px-3 hidden sm:table-cell">
                        <p className={`whitespace-nowrap ${w.status === 'overdue' ? 'font-medium text-critical-ink' : 'text-ink'}`}>{formatRelative(w.daysUntilDue)}</p>
                        <p className="text-xs text-ink-3">{formatDate(w.dueDate)}</p>
                      </td>
                      <td className="td px-3 hidden md:table-cell">
                        {w.phone ? (
                          <a href={`tel:${w.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-2 hover:text-brand">
                            <Phone className="size-3.5" aria-hidden />
                            <span className="tabular-nums">{w.phone}</span>
                          </a>
                        ) : (
                          <span className="text-ink-3">No phone</span>
                        )}
                        <div className="flex items-center gap-1.5">
                          {w.guardianName && <span className="text-xs text-ink-3">{w.guardianName}</span>}
                          <button
                            className="inline-flex items-center gap-1 rounded text-xs font-medium text-brand hover:underline"
                            onClick={() => setReminderItems(byPatient.get(w.patientId) ?? [w])}
                          >
                            <MessageSquareText className="size-3" aria-hidden /> Remind
                          </button>
                        </div>
                      </td>
                      <td className="td px-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            className="btn-ghost btn-sm md:hidden"
                            onClick={() => setReminderItems(byPatient.get(w.patientId) ?? [w])}
                            aria-label={`Send reminder to ${w.guardianName || w.patientName}`}
                            title="Send reminder"
                          >
                            <MessageSquareText className="size-3.5" aria-hidden />
                          </button>
                          <button className="btn-secondary btn-sm" onClick={() => openDose(w)}>
                            <Syringe className="size-3.5" aria-hidden /> Record
                          </button>
                        </div>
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

      <ReminderModal items={reminderItems} onClose={() => setReminderItems(null)} />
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

function exportWorklist(worklist: readonly WorklistItem[]) {
  downloadCsv(
    'follow-up-worklist',
    ['Child', 'Guardian', 'Phone', 'Vaccine', 'Due date', 'Status', 'Days overdue'],
    worklist.map((w) => [
      w.patientName,
      w.guardianName,
      w.phone,
      w.vaccineName,
      w.dueDate,
      w.status === 'overdue' ? 'Overdue' : 'Due soon',
      w.daysUntilDue < 0 ? -w.daysUntilDue : 0,
    ]),
  );
}
