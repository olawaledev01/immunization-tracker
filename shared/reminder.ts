import { daysBetween } from './dates';
import type { WorklistItem } from './types';

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const short = (iso: string) => dateFmt.format(new Date(`${iso}T00:00:00Z`));

/** Keeps SMS short: past this many vaccines, name only the first few. */
const MAX_LISTED = 4;

function summarise(names: readonly string[]): string {
  if (names.length <= MAX_LISTED) return list(names);
  return `${names.length} vaccinations, including ${list(names.slice(0, 3))}`;
}

function list(items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * Builds a short SMS reminder for one child from their worklist items.
 * Overdue doses are mentioned first, then doses due soon. The text stays
 * plain ASCII so it fits in as few SMS segments as possible.
 */
export function reminderMessage(items: readonly WorklistItem[], today: string, clinic = 'the clinic'): string {
  if (items.length === 0) return '';
  const first = items[0]!;
  const greeting = first.guardianName ? `Hello ${first.guardianName.split(' ')[0]}` : 'Hello';
  const child = first.patientName.split(' ')[0];

  const overdue = items.filter((i) => i.status === 'overdue').map((i) => i.vaccineName);
  const due = items.filter((i) => i.status === 'due');

  const parts: string[] = [];
  if (overdue.length) parts.push(`${child} has missed ${summarise(overdue)}`);
  if (due.length) {
    const soonest = due.map((i) => i.dueDate).sort()[0]!;
    const when = daysBetween(today, soonest) <= 0 ? 'today' : `on ${short(soonest)}`;
    parts.push(`${overdue.length ? 'and is' : `${child} is`} due for ${summarise(due.map((i) => i.vaccineName))} ${when}`);
  }

  return `${greeting}, reminder from ${clinic}: ${parts.join(' ')}. Please bring ${child} and the vaccination card.`;
}

/** Groups worklist items by child, keeping the worklist's order. */
export function groupByPatient(items: readonly WorklistItem[]): Map<string, WorklistItem[]> {
  const map = new Map<string, WorklistItem[]>();
  for (const item of items) {
    const list = map.get(item.patientId);
    if (list) list.push(item);
    else map.set(item.patientId, [item]);
  }
  return map;
}
