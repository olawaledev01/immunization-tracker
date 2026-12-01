import { addDays, daysBetween } from './dates';
import { VACCINES } from './vaccines';
import type { Dose, DoseStatus, Patient, ScheduleItem, ScheduleSummary } from './types';

/** A dose counts as "due" from this many days before its due date. */
export const DUE_SOON_WINDOW_DAYS = 14;

export function statusFor(daysUntilDue: number, given: boolean): DoseStatus {
  if (given) return 'completed';
  if (daysUntilDue < 0) return 'overdue';
  if (daysUntilDue <= DUE_SOON_WINDOW_DAYS) return 'due';
  return 'upcoming';
}

export function buildSchedule(
  patient: Pick<Patient, 'dob'>,
  doses: readonly Dose[],
  today: string,
): ScheduleItem[] {
  const given = new Map(doses.map((d) => [d.vaccineId, d]));

  return VACCINES.map((vaccine) => {
    const dueDate = addDays(patient.dob, vaccine.ageDays);
    const dose = given.get(vaccine.id) ?? null;
    const daysUntilDue = daysBetween(today, dueDate);
    return {
      vaccine,
      dueDate,
      daysUntilDue,
      status: statusFor(daysUntilDue, dose !== null),
      dose,
      daysLate: dose ? Math.max(0, daysBetween(dueDate, dose.dateGiven)) : null,
    };
  });
}

export function summarize(schedule: readonly ScheduleItem[]): ScheduleSummary {
  const counts: Record<DoseStatus, number> = { completed: 0, overdue: 0, due: 0, upcoming: 0 };
  for (const item of schedule) counts[item.status]++;

  // Coverage only counts doses whose due date has arrived. A newborn isn't
  // "behind" on a measles dose due at 9 months.
  const completedDue = schedule.filter((i) => i.status === 'completed' && i.daysUntilDue <= 0).length;
  const dueSoFar = completedDue + counts.overdue + schedule.filter((i) => i.status === 'due' && i.daysUntilDue <= 0).length;

  return {
    ...counts,
    total: schedule.length,
    coverage: dueSoFar === 0 ? 100 : Math.round((completedDue / dueSoFar) * 100),
    upToDate: counts.overdue === 0,
  };
}
