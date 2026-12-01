import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchedule, summarize } from './schedule';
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
