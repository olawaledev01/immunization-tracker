import { buildSchedule } from './schedule';
import type { Dose, MonthlyReportRow, Patient, ReportData } from './types';

/** A dose counts as "on time" if given within this many days of its due date. */
export const ON_TIME_DAYS = 7;

/** The last `count` calendar months up to and including `today`'s month, oldest first. */
export function lastMonths(today: string, count: number): string[] {
  const [y, m] = today.split('-').map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (count - 1 - i), 1));
    return d.toISOString().slice(0, 7);
  });
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

const rate = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 100));

/** Monthly activity report: doses given, timeliness and registrations. */
export function buildReport(
  patients: readonly Patient[],
  dosesByPatient: ReadonlyMap<string, readonly Dose[]>,
  today: string,
  monthCount: number,
): ReportData {
  const months = lastMonths(today, monthCount);
  const rows = new Map<string, MonthlyReportRow>(
    months.map((month) => [month, { month, dosesGiven: 0, onTime: 0, onTimeRate: null, registrations: 0 }]),
  );
  const delays: number[] = [];

  for (const patient of patients) {
    const created = rows.get(patient.createdAt.slice(0, 7));
    if (created && patient.createdAt.slice(0, 10) <= today) created.registrations++;

    const schedule = buildSchedule(patient, dosesByPatient.get(patient.id) ?? [], today);
    for (const item of schedule) {
      if (!item.dose || item.dose.dateGiven > today) continue;
      const row = rows.get(item.dose.dateGiven.slice(0, 7));
      if (!row) continue;
      row.dosesGiven++;
      const late = item.daysLate ?? 0;
      if (late <= ON_TIME_DAYS) row.onTime++;
      delays.push(late);
    }
  }

  const list = [...rows.values()].map((r) => ({ ...r, onTimeRate: rate(r.onTime, r.dosesGiven) }));
  const dosesGiven = list.reduce((n, r) => n + r.dosesGiven, 0);
  return {
    months: list,
    totals: {
      dosesGiven,
      onTimeRate: rate(
        list.reduce((n, r) => n + r.onTime, 0),
        dosesGiven,
      ),
      medianDelayDays: median(delays),
      registrations: list.reduce((n, r) => n + r.registrations, 0),
    },
    onTimeDays: ON_TIME_DAYS,
  };
}
