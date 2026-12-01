import { daysBetween, todayIso } from '../../../shared/dates';

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDate(iso: string): string {
  return dateFmt.format(new Date(`${iso}T00:00:00Z`));
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Age as a clinician would say it: days, then weeks, then months, then years and months. */
export function formatAge(dob: string, today = todayIso()): string {
  const days = daysBetween(dob, today);
  if (days < 14) return plural(days, 'day');
  if (days < 98) return plural(Math.floor(days / 7), 'week');
  const months = Math.floor(days / 30.4375);
  if (months < 24) return plural(months, 'month');
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return rest ? `${plural(years, 'yr')} ${rest} mo` : plural(years, 'year');
}

export function formatRelative(daysUntil: number): string {
  if (daysUntil === 0) return 'Due today';
  if (daysUntil === 1) return 'Due tomorrow';
  if (daysUntil > 0) return `In ${plural(daysUntil, 'day')}`;
  const late = -daysUntil;
  if (late < 14) return `${plural(late, 'day')} overdue`;
  if (late < 60) return `${plural(Math.floor(late / 7), 'week')} overdue`;
  return `${plural(Math.floor(late / 30.4375), 'month')} overdue`;
}

export function initials(first: string, last: string): string {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();
}
