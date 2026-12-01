import { useState } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import type { VaccineCoverage } from '../../../shared/types';

const TARGET = 90; // WHO coverage target, %

/**
 * Horizontal bar chart of coverage per vaccine. One series, so there's no legend:
 * the title names it. Bars are 12px with a 4px rounded data end, square at the
 * baseline. Every bar is value-labelled, so there are no gridlines. A table view
 * gives an accessible alternative.
 */
export function CoverageChart({ data }: { data: VaccineCoverage[] }) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [hover, setHover] = useState<string | null>(null);

  return (
    <section className="card p-5" aria-labelledby="coverage-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="coverage-title" className="font-semibold text-ink">
            Coverage by vaccine
          </h2>
          <p className="text-sm text-ink-2">Share of children old enough for each dose who have received it</p>
        </div>
        <div className="no-print inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="View">
          {(['chart', 'table'] as const).map((v) => {
            const Icon = v === 'chart' ? BarChart3 : Table2;
            return (
              <button
                key={v}
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                  view === v ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink'
                }`}
              >
                <Icon className="size-3.5" aria-hidden />
                {v}
              </button>
            );
          })}
        </div>
      </div>

      {view === 'chart' ? (
        <div className="relative">
          {/* Target reference line */}
          <div className="pointer-events-none absolute inset-y-0 right-12 left-[5.5rem]" aria-hidden>
            <div className="absolute inset-y-0 w-px bg-line-strong" style={{ left: `${TARGET}%` }}>
              <span className="absolute -top-0.5 left-1.5 text-[11px] whitespace-nowrap text-ink-3">{TARGET}% target</span>
            </div>
          </div>
          <ul className="space-y-0.5 pt-5" role="list">
            {data.map((d) => {
              const active = hover === d.vaccineId;
              const notDue = d.eligible === 0;
              return (
                <li
                  key={d.vaccineId}
                  className={`relative flex items-center gap-2 rounded-md py-[5px] ${active ? 'bg-surface-2' : ''}`}
                  onMouseEnter={() => setHover(d.vaccineId)}
                  onMouseLeave={() => setHover(null)}
                  tabIndex={0}
                  onFocus={() => setHover(d.vaccineId)}
                  onBlur={() => setHover(null)}
                  aria-label={
                    notDue
                      ? `${d.vaccineName}: no children due yet`
                      : `${d.vaccineName}: ${d.coverage}%, ${d.vaccinated} of ${d.eligible} children`
                  }
                >
                  <span className="w-20 shrink-0 pl-1.5 text-xs text-ink-2">{d.vaccineName}</span>
                  {/* baseline */}
                  <div className="relative h-3 flex-1 border-l border-line-strong">
                    {!notDue && d.coverage > 0 && (
                      <div
                        className="h-full rounded-r bg-series-1 transition-[width] duration-500"
                        style={{ width: `${d.coverage}%` }}
                      />
                    )}
                  </div>
                  <span className="w-10 shrink-0 text-right text-xs font-medium text-ink tabular-nums">
                    {notDue ? <span className="font-normal text-ink-3">n/a</span> : `${d.coverage}%`}
                  </span>
                  {active && (
                    <div
                      role="tooltip"
                      className="pointer-events-none absolute bottom-full left-24 z-10 mb-1 rounded-lg border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-lg"
                    >
                      <p className="font-semibold text-ink">{d.vaccineName}</p>
                      {notDue ? (
                        <p className="text-ink-2">No children old enough yet</p>
                      ) : (
                        <p className="text-ink-2">
                          <span className="font-medium text-ink tabular-nums">{d.vaccinated}</span> of{' '}
                          <span className="tabular-nums">{d.eligible}</span> eligible children ·{' '}
                          <span className="font-medium text-ink">{d.coverage}%</span>
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-line">
              <tr>
                <th className="th pl-0">Vaccine</th>
                <th className="th text-right">Vaccinated</th>
                <th className="th text-right">Eligible</th>
                <th className="th pr-0 text-right">Coverage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.map((d) => (
                <tr key={d.vaccineId}>
                  <td className="td py-2 pl-0 text-ink">{d.vaccineName}</td>
                  <td className="td py-2 text-right text-ink-2 tabular-nums">{d.vaccinated}</td>
                  <td className="td py-2 text-right text-ink-2 tabular-nums">{d.eligible}</td>
                  <td className="td py-2 pr-0 text-right font-medium text-ink tabular-nums">{d.eligible ? `${d.coverage}%` : 'n/a'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
