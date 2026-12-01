import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, summarize, validateDoseTiming } from './schedule';
import { addDays, daysBetween, isIsoDate } from './dates';
import type { Dose } from './types';

const dose = (vaccineId: string, dateGiven: string): Dose => ({
  id: vaccineId, patientId: 'p', vaccineId, dateGiven, batchNumber: '', administeredBy: '', notes: '',
});

test('date helpers', () => {
  assert.equal(addDays('2026-01-01', 70), '2026-03-12');
  assert.equal(daysBetween('2026-03-12', '2026-03-10'), -2);
  assert.ok(isIsoDate('2024-02-29'));
  assert.ok(!isIsoDate('2026-02-29'));
  assert.ok(!isIsoDate('2026-1-1'));
});

test('statuses follow the due date and the 14-day window', () => {
  const statusOn = (today: string) =>
    buildSchedule({ dob: '2026-01-01' }, [], today).find((s) => s.vaccine.id === 'penta2')!.status; // due 2026-03-12

  assert.equal(statusOn('2026-02-25'), 'upcoming'); // 15 days before
  assert.equal(statusOn('2026-02-26'), 'due');      // 14 days before
  assert.equal(statusOn('2026-03-12'), 'due');      // due today
  assert.equal(statusOn('2026-03-13'), 'overdue');
});

test('completed doses record how late they were given', () => {
  const schedule = buildSchedule({ dob: '2026-01-01' }, [dose('penta1', '2026-02-20')], '2026-03-01');
  const penta1 = schedule.find((s) => s.vaccine.id === 'penta1')!; // due 2026-02-12
  assert.equal(penta1.status, 'completed');
  assert.equal(penta1.daysLate, 8);
});

test('coverage only counts doses that are already due', () => {
  // 50 days old: birth doses (3) and 6-week doses (4) are due; nothing else.
  const schedule = buildSchedule(
    { dob: '2026-01-01' },
    [dose('bcg', '2026-01-01'), dose('opv0', '2026-01-01'), dose('hepb0', '2026-01-01')],
    '2026-02-20',
  );
  const s = summarize(schedule);
  assert.equal(s.completed, 3);
  assert.equal(s.overdue, 4);
  assert.equal(s.coverage, 43); // 3 of 7
  assert.equal(s.upToDate, false);
});

test('a newborn with nothing due yet has full coverage', () => {
  const s = summarize(buildSchedule({ dob: '2026-01-10' }, [], '2026-01-05'));
  assert.equal(s.coverage, 100);
  assert.equal(s.upToDate, true);
});

// ---------- catch-up rules ----------

test('a late dose pushes the next dose in its series back by the minimum interval', () => {
  // Penta 1 due 2026-02-12 but given 2026-03-01, so Penta 2 is due 28 days later, not on 2026-03-12.
  const schedule = buildSchedule({ dob: '2026-01-01' }, [dose('penta1', '2026-03-01')], '2026-03-05');
  const penta2 = schedule.find((s) => s.vaccine.id === 'penta2')!;
  assert.equal(penta2.scheduledDate, '2026-03-12');
  assert.equal(penta2.dueDate, '2026-03-29');
  // ...and Penta 3 moves with it.
  assert.equal(schedule.find((s) => s.vaccine.id === 'penta3')!.dueDate, '2026-04-26');
  // Other series are unaffected.
  assert.equal(schedule.find((s) => s.vaccine.id === 'pcv2')!.dueDate, '2026-03-12');
});

test('doses past their age limit are missed, not overdue', () => {
  const schedule = buildSchedule({ dob: '2026-01-01' }, [], '2026-01-20'); // 19 days old
  const status = (id: string) => schedule.find((s) => s.vaccine.id === id)!.status;
  assert.equal(status('opv0'), 'missed'); // limit 14 days
  assert.equal(status('hepb0'), 'missed');
  assert.equal(status('bcg'), 'overdue'); // limit 12 months
  const s = summarize(schedule);
  assert.equal(s.missed, 2);
  assert.equal(s.coverage, 0); // missed doses still count against coverage
});

test('a missed OPV 0 does not delay OPV 1', () => {
  const schedule = buildSchedule({ dob: '2026-01-01' }, [], '2026-02-01');
  assert.equal(schedule.find((s) => s.vaccine.id === 'opv1')!.dueDate, '2026-02-12');
});

test('dose timing validation', () => {
  const p = { dob: '2026-01-01' };
  const given = [dose('penta1', '2026-03-01')];
  // Too soon after Penta 1 (needs 28 days, 4-day grace).
  assert.match(validateDoseTiming(p, given, 'penta2', '2026-03-20')!, /at least 28 days after Penta 1/);
  assert.equal(validateDoseTiming(p, given, 'penta2', '2026-03-25'), null); // within the grace period
  // Too young.
  assert.match(validateDoseTiming(p, [], 'measles1', '2026-03-01')!, /too early/);
  // Past the age limit.
  assert.match(validateDoseTiming(p, [], 'opv0', '2026-01-20')!, /age limit/);
  // Moving Penta 1 later would break the gap to an already-recorded Penta 2.
  const both = [dose('penta1', '2026-02-12'), dose('penta2', '2026-03-12')];
  assert.match(validateDoseTiming(p, both, 'penta1', '2026-03-01')!, /must be at least 28 days before/);
});
