import { useState } from 'react';
import { Clock, Hourglass, Syringe, UserPlus } from 'lucide-react';
import { api } from '../api';
import { useAsync } from '../lib/useAsync';
import { ErrorState, Loading, PageHeader, StatCard } from '../components/ui';
import { MonthlyChart } from '../components/MonthlyChart';

const RANGES = [6, 12, 24] as const;
type Range = (typeof RANGES)[number];

export function Reports() {
  const [months, setMonths] = useState<Range>(12);
  const { data, error, loading, reload } = useAsync(() => api.report(months), [months]);

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading />;

  const { totals } = data;
  const fmtPct = (v: number) => `${v}%`;
  const fmtCount = (v: number) => v.toLocaleString();

  return (
    <>
      <PageHeader title="Reports" subtitle="Vaccination activity and timeliness over time" />

      {/* One filter row above everything it scopes */}
      <div className="mb-5 flex items-center gap-3">
        <span className="text-sm text-ink-2">Period</span>
        <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Period">
          {RANGES.map((r) => (
            <button
              key={r}
              onClick={() => setMonths(r)}
              aria-pressed={months === r}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${months === r ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink'}`}
            >
              Last {r} months
            </button>
          ))}
        </div>
      </div>

      {/* Refetch keeps the frame: dim, don't blank */}
      <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Doses given" value={fmtCount(totals.dosesGiven)} icon={Syringe} tone="brand" hint={`In the last ${months} months`} />
          <StatCard
            label="Given on time"
            value={totals.onTimeRate === null ? 'n/a' : `${totals.onTimeRate}%`}
            icon={Clock}
            tone={totals.onTimeRate === null ? 'neutral' : totals.onTimeRate >= 80 ? 'good' : totals.onTimeRate >= 60 ? 'warning' : 'critical'}
            hint={`Within ${data.onTimeDays} days of the due date`}
          />
          <StatCard
            label="Median delay"
            value={totals.medianDelayDays === null ? 'n/a' : `${totals.medianDelayDays} ${totals.medianDelayDays === 1 ? 'day' : 'days'}`}
            icon={Hourglass}
            tone="neutral"
            hint="From due date to date given"
          />
          <StatCard label="New registrations" value={fmtCount(totals.registrations)} icon={UserPlus} tone="neutral" hint="Children added" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <MonthlyChart
            title="Doses given"
            subtitle="Vaccine doses recorded each month"
            kind="column"
            format={fmtCount}
            data={data.months.map((m, i, all) => ({ month: m.month, value: m.dosesGiven, detail: i === all.length - 1 ? 'Month to date' : undefined }))}
          />
          <MonthlyChart
            title="On-time rate"
            subtitle={`Doses given within ${data.onTimeDays} days of the due date`}
            kind="line"
            yMax={100}
            format={fmtPct}
            emptyLabel="No doses given in this period"
            data={data.months.map((m, i, all) => ({
              month: m.month,
              value: m.onTimeRate,
              detail: m.dosesGiven ? `${m.onTime} of ${m.dosesGiven} doses${i === all.length - 1 ? ' · month to date' : ''}` : undefined,
            }))}
          />
        </div>
      </div>
    </>
  );
}
