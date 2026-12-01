import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BarChart3, Table2 } from 'lucide-react';

export interface MonthPoint {
  month: string; // YYYY-MM
  value: number | null;
  /** Extra line shown in the tooltip, e.g. "12 of 15 doses". */
  detail?: string;
}

interface Props {
  title: string;
  subtitle: string;
  kind: 'column' | 'line';
  data: MonthPoint[];
  format: (v: number) => string;
  /** Fixed y-axis maximum (e.g. 100 for percentages). Defaults to a nice value above the data. */
  yMax?: number;
  emptyLabel?: string;
}

const HEIGHT = 240;
const M = { top: 22, right: 20, bottom: 28, left: 40 };
const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });
const fullFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const toDate = (m: string) => new Date(`${m}-01T00:00:00Z`);

/** Month labels for the indices shown; the year appears on the first label and wherever it changes. */
function monthLabels(months: string[], shown: (i: number) => boolean): Map<number, string> {
  const labels = new Map<number, string>();
  let prevYear = '';
  months.forEach((m, i) => {
    if (!shown(i)) return;
    const year = m.slice(0, 4);
    const short = monthFmt.format(toDate(m));
    labels.set(i, year !== prevYear ? `${short} ’${m.slice(2, 4)}` : short);
    prevYear = year;
  });
  return labels;
}

/** Clean axis ticks: 0 and multiples of 1, 2, 2.5 or 5 × 10ⁿ, about four of them. */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * pow).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toFixed(6));
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * One-series monthly chart (columns for counts, a line for rates), drawn in SVG.
 * One series, so no legend: the title names it. Hover or focus shows a tooltip,
 * the latest and peak values are labelled, and a table view shows every value.
 */
export function MonthlyChart({ title, subtitle, kind, data, format, yMax, emptyLabel = 'No data in this period' }: Props) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const values = data.map((d) => d.value).filter((v): v is number => v !== null);
  // A 0% rate is still data; a month with zero doses is not worth drawing as columns.
  const isEmpty = values.length === 0 || (kind === 'column' && values.every((v) => v === 0));
  const ticks = yMax !== undefined ? niceTicks(yMax).filter((t) => t <= yMax) : niceTicks(Math.max(...values, 0));
  const top = ticks.at(-1)!;

  const plotW = Math.max(0, width - M.left - M.right);
  const plotH = HEIGHT - M.top - M.bottom;
  const band = data.length ? plotW / data.length : 0;
  const cx = (i: number) => M.left + band * (i + 0.5);
  const y = (v: number) => M.top + plotH - (v / top) * plotH;
  const barW = Math.min(24, band * 0.62);
  const labelEvery = band < 34 ? 2 : 1;
  // Always label the latest month; step back from it.
  const xLabels = monthLabels(
    data.map((d) => d.month),
    (i) => (data.length - 1 - i) % labelEvery === 0,
  );

  // Label only the latest value and the peak (selective labelling).
  const lastIdx = data.reduce((last, d, i) => (d.value !== null ? i : last), -1);
  const peakIdx = values.length ? data.findIndex((d) => d.value === Math.max(...values)) : -1;
  // Skip the peak label when it shows the same value as the latest one.
  const showPeak = peakIdx >= 0 && peakIdx !== lastIdx && data[peakIdx]!.value !== data[lastIdx]?.value;
  const labelled = new Set([lastIdx, ...(showPeak ? [peakIdx] : [])].filter((i) => i >= 0));

  // Line segments break at months with no value.
  const segments: { i: number; v: number }[][] = [];
  data.forEach((d, i) => {
    if (d.value === null) return segments.push([]);
    if (segments.length === 0) segments.push([]);
    segments.at(-1)!.push({ i, v: d.value });
  });

  const hovered = hover !== null ? data[hover] : undefined;

  return (
    <section className="card p-5" aria-label={title}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-ink">{title}</h2>
          <p className="text-sm text-ink-2">{subtitle}</p>
        </div>
        <ViewToggle view={view} onChange={setView} />
      </div>

      {view === 'table' ? (
        <div className="max-h-[260px] overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 border-b border-line bg-surface">
              <tr>
                <th className="th pl-0">Month</th>
                <th className="th pr-0 text-right">{title}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...data].reverse().map((d) => (
                <tr key={d.month}>
                  <td className="td py-2 pl-0 text-ink">{fullFmt.format(toDate(d.month))}</td>
                  <td className="td py-2 pr-0 text-right font-medium text-ink tabular-nums">
                    {d.value === null ? <span className="font-normal text-ink-3">n/a</span> : format(d.value)}
                    {d.detail && <span className="ml-2 text-xs font-normal text-ink-3">{d.detail}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div ref={ref} className="relative" style={{ height: HEIGHT }}>
          {width > 0 && (
            <svg width={width} height={HEIGHT} role="img" aria-label={`${title}, by month. Use the table view for exact values.`} className="block overflow-visible">
              {/* gridlines + y ticks */}
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line-strong)' : 'var(--line)'} strokeWidth={1} shapeRendering="crispEdges" />
                  <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[11px] tabular-nums">
                    {format(t)}
                  </text>
                </g>
              ))}

              {/* x labels */}
              {[...xLabels].map(([i, label]) => (
                <text key={i} x={cx(i)} y={HEIGHT - 8} textAnchor="middle" className={`text-[11px] ${hover === i ? 'fill-ink' : 'fill-ink-3'}`}>
                  {label}
                </text>
              ))}

              {kind === 'line' && hover !== null && (
                <line x1={cx(hover)} x2={cx(hover)} y1={M.top} y2={M.top + plotH} stroke="var(--line-strong)" strokeWidth={1} shapeRendering="crispEdges" />
              )}

              {kind === 'column' &&
                data.map((d, i) => {
                  if (!d.value) return null;
                  const x = cx(i) - barW / 2;
                  const yTop = y(d.value);
                  const h = M.top + plotH - yTop;
                  const r = Math.min(4, h, barW / 2);
                  // Rounded data end at the top, square at the baseline.
                  const path = `M${x},${yTop + h} V${yTop + r} Q${x},${yTop} ${x + r},${yTop} H${x + barW - r} Q${x + barW},${yTop} ${x + barW},${yTop + r} V${yTop + h} Z`;
                  return <path key={d.month} d={path} fill="var(--series-1)" opacity={hover === null || hover === i ? 1 : 0.55} />;
                })}

              {kind === 'line' &&
                segments.map((seg, si) =>
                  seg.length > 1 ? (
                    <polyline
                      key={si}
                      points={seg.map((p) => `${cx(p.i)},${y(p.v)}`).join(' ')}
                      fill="none"
                      stroke="var(--series-1)"
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  ) : null,
                )}
              {kind === 'line' &&
                data.map((d, i) =>
                  d.value !== null && (hover === i || i === lastIdx || segments.some((s) => s.length === 1 && s[0]!.i === i)) ? (
                    <circle key={d.month} cx={cx(i)} cy={y(d.value)} r={4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2} />
                  ) : null,
                )}

              {/* selective value labels: latest + peak */}
              {!isEmpty &&
                [...labelled].map((i) => {
                  const v = data[i]!.value!;
                  return (
                    <text key={i} x={cx(i)} y={y(v) - 8} textAnchor="middle" className="fill-ink text-[11px] font-medium tabular-nums">
                      {format(v)}
                    </text>
                  );
                })}

              {/* hit targets: the whole band, bigger than the mark */}
              {data.map((d, i) => (
                <rect
                  key={d.month}
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={plotH}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${fullFmt.format(toDate(d.month))}: ${d.value === null ? 'no data' : format(d.value)}`}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  className="outline-none"
                />
              ))}
            </svg>
          )}

          {isEmpty && <p className="absolute inset-0 grid place-items-center text-sm text-ink-3">{emptyLabel}</p>}

          {hovered && hover !== null && (
            <Tooltip x={cx(hover)} width={width} y={hovered.value === null ? M.top + plotH / 2 : y(hovered.value)}>
              <p className="text-base font-semibold text-ink tabular-nums">{hovered.value === null ? 'n/a' : format(hovered.value)}</p>
              <p className="text-ink-2">{fullFmt.format(toDate(hovered.month))}</p>
              {hovered.detail && <p className="text-ink-3">{hovered.detail}</p>}
            </Tooltip>
          )}
        </div>
      )}
    </section>
  );
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  // Keep the tooltip inside the chart: flip to the left of the point on the right half.
  const right = x > width / 2;
  return (
    <div
      role="tooltip"
      className="pointer-events-none absolute z-10 rounded-lg border border-line bg-surface px-3 py-2 text-xs whitespace-nowrap shadow-lg"
      style={{ top: Math.max(0, y - 30), ...(right ? { right: width - x + 12 } : { left: x + 12 }) }}
    >
      {children}
    </div>
  );
}

function ViewToggle({ view, onChange }: { view: 'chart' | 'table'; onChange: (v: 'chart' | 'table') => void }) {
  return (
    <div className="no-print inline-flex rounded-lg border border-line p-0.5" role="group" aria-label="View">
      {(['chart', 'table'] as const).map((v) => {
        const Icon = v === 'chart' ? BarChart3 : Table2;
        return (
          <button
            key={v}
            onClick={() => onChange(v)}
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
  );
}
