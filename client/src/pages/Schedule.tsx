import { GRACE_DAYS, MILESTONES, VACCINES } from '../../../shared/vaccines';
import { PageHeader } from '../components/ui';

function formatAgeLimit(days: number): string {
  if (days % 365 === 0) return `${days / 365} ${days === 365 ? 'year' : 'years'}`;
  if (days % 7 === 0) return `${days / 7} weeks`;
  return `${days} days`;
}

export function Schedule() {
  return (
    <>
      <PageHeader
        title="Vaccine schedule"
        subtitle="The routine childhood schedule this app uses to calculate due dates"
      />
      <div className="grid gap-4 md:grid-cols-2">
        {MILESTONES.map((m) => {
          const vaccines = VACCINES.filter((v) => v.milestone === m);
          return (
            <section key={m} className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line bg-surface-2/50 px-5 py-3">
                <h2 className="font-semibold text-ink">{m === 'Birth' ? 'At birth' : m}</h2>
                <span className="text-xs text-ink-3">{vaccines.length} {vaccines.length === 1 ? 'vaccine' : 'vaccines'}</span>
              </div>
              <ul className="divide-y divide-line">
                {vaccines.map((v) => (
                  <li key={v.id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-ink">{v.name}</p>
                      <p className="text-xs text-ink-3">{v.disease}</p>
                      {(v.maxAgeDays !== null || (v.series && v.milestone !== 'Birth')) && (
                        <p className="mt-0.5 text-xs text-ink-3">
                          {[
                            v.series && v.milestone !== 'Birth' && `≥ ${v.minIntervalDays} days after previous dose`,
                            v.maxAgeDays !== null && `not given after ${formatAgeLimit(v.maxAgeDays)}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md bg-surface-2 px-2 py-0.5 text-xs text-ink-2">{v.route}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-ink-3">
        Catch-up rules: doses in a series are spaced at least 4 weeks apart, so a late dose moves the next one back. Doses
        given up to {GRACE_DAYS} days early still count. Past a vaccine's age limit it is marked missed instead of overdue.
        <br />
        Based on the WHO Expanded Programme on Immunization. National schedules differ, so update <code>shared/vaccines.ts</code> to match yours.
      </p>
    </>
  );
}
