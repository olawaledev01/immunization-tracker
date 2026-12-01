import { addDays, daysBetween } from './dates';
import { GRACE_DAYS, VACCINES, VACCINES_BY_ID } from './vaccines';
import type { Dose, DoseStatus, Patient, ScheduleItem, ScheduleSummary } from './types';

/** A dose counts as "due" from this many days before its due date. */
export const DUE_SOON_WINDOW_DAYS = 14;

export function statusFor(daysUntilDue: number, given: boolean, pastAgeLimit = false): DoseStatus {
  if (given) return 'completed';
  if (pastAgeLimit) return 'missed';
  if (daysUntilDue < 0) return 'overdue';
  if (daysUntilDue <= DUE_SOON_WINDOW_DAYS) return 'due';
  return 'upcoming';
}

const later = (a: string, b: string) => (a > b ? a : b);

/**
 * Builds a child's schedule, with catch-up rules applied:
 *
 * - A dose is due at `date of birth + recommended age`, but never sooner than
 *   `minIntervalDays` after the previous dose in the same series. If Penta 1
 *   is given late, Penta 2 moves back to keep the 4-week gap.
 * - A dose past its age limit (e.g. OPV 0 after 2 weeks) is "missed": it is
 *   no longer given, so it isn't counted as overdue.
 */
export function buildSchedule(
  patient: Pick<Patient, 'dob'>,
  doses: readonly Dose[],
  today: string,
): ScheduleItem[] {
  const given = new Map(doses.map((d) => [d.vaccineId, d]));
  // For each series: the date of the latest dose (given, or else its due date).
  const seriesAnchor = new Map<string, string>();

  return VACCINES.map((vaccine) => {
    const scheduledDate = addDays(patient.dob, vaccine.ageDays);
    const anchor = vaccine.series ? seriesAnchor.get(vaccine.series) : undefined;
    const dueDate = anchor ? later(scheduledDate, addDays(anchor, vaccine.minIntervalDays)) : scheduledDate;
    const lastDate = vaccine.maxAgeDays === null ? null : addDays(patient.dob, vaccine.maxAgeDays);
    const dose = given.get(vaccine.id) ?? null;
    const daysUntilDue = daysBetween(today, dueDate);
    const status = statusFor(daysUntilDue, dose !== null, lastDate !== null && today > lastDate);

    // A missed dose doesn't hold up the rest of its series.
    if (vaccine.series && status !== 'missed') seriesAnchor.set(vaccine.series, dose ? dose.dateGiven : dueDate);

    return {
      vaccine,
      scheduledDate,
      dueDate,
      lastDate,
      daysUntilDue,
      status,
      dose,
      daysLate: dose ? Math.max(0, daysBetween(dueDate, dose.dateGiven)) : null,
    };
  });
}

/**
 * Checks whether `dateGiven` is a valid date to give `vaccineId`, given the
 * child's other recorded doses. Returns an error message, or null if valid.
 */
export function validateDoseTiming(
  patient: Pick<Patient, 'dob'>,
  doses: readonly Dose[],
  vaccineId: string,
  dateGiven: string,
): string | null {
  const vaccine = VACCINES_BY_ID.get(vaccineId);
  if (!vaccine) return 'Unknown vaccine';

  // Judge the dose against the schedule built from the *other* doses.
  const others = doses.filter((d) => d.vaccineId !== vaccineId);
  const schedule = buildSchedule(patient, others, dateGiven);
  const item = schedule.find((s) => s.vaccine.id === vaccineId)!;

  if (item.lastDate && dateGiven > item.lastDate) {
    return `${vaccine.shortName} is not given after ${item.lastDate} (age limit)`;
  }

  const earliest = addDays(item.dueDate, -GRACE_DAYS);
  if (dateGiven < earliest) {
    const prev = previousInSeries(vaccineId, others);
    return prev
      ? `${vaccine.shortName} must be at least ${vaccine.minIntervalDays} days after ${prev.vaccine.shortName} (given ${prev.dose.dateGiven}). Earliest valid date: ${earliest}`
      : `${vaccine.shortName} is too early for this child's age. Earliest valid date: ${earliest}`;
  }

  // The new date must not break the interval to a later dose that's already recorded.
  const next = nextInSeries(vaccineId, others);
  if (next && daysBetween(dateGiven, next.dose.dateGiven) < next.vaccine.minIntervalDays - GRACE_DAYS) {
    return `${next.vaccine.shortName} was given on ${next.dose.dateGiven}, so ${vaccine.shortName} must be at least ${next.vaccine.minIntervalDays} days before that`;
  }

  return null;
}

function seriesNeighbours(vaccineId: string, doses: readonly Dose[]) {
  const vaccine = VACCINES_BY_ID.get(vaccineId);
  if (!vaccine?.series) return { before: [], after: [] };
  const inSeries = VACCINES.filter((v) => v.series === vaccine.series);
  const idx = inSeries.findIndex((v) => v.id === vaccineId);
  const withDose = (list: typeof inSeries) =>
    list.flatMap((v) => {
      const dose = doses.find((d) => d.vaccineId === v.id);
      return dose ? [{ vaccine: v, dose }] : [];
    });
  return { before: withDose(inSeries.slice(0, idx)), after: withDose(inSeries.slice(idx + 1)) };
}

const previousInSeries = (vaccineId: string, doses: readonly Dose[]) => seriesNeighbours(vaccineId, doses).before.at(-1);
const nextInSeries = (vaccineId: string, doses: readonly Dose[]) => seriesNeighbours(vaccineId, doses).after[0];

export function summarize(schedule: readonly ScheduleItem[]): ScheduleSummary {
  const counts: Record<DoseStatus, number> = { completed: 0, overdue: 0, due: 0, upcoming: 0, missed: 0 };
  for (const item of schedule) counts[item.status]++;

  // Coverage only counts doses whose due date has arrived. A newborn isn't
  // "behind" on a measles dose due at 9 months. Missed doses count against coverage.
  const isDue = (i: ScheduleItem) => i.daysUntilDue <= 0 || i.status === 'missed';
  const dueItems = schedule.filter(isDue);
  const completedDue = dueItems.filter((i) => i.status === 'completed').length;

  return {
    ...counts,
    total: schedule.length,
    coverage: dueItems.length === 0 ? 100 : Math.round((completedDue / dueItems.length) * 100),
    upToDate: counts.overdue === 0,
  };
}
