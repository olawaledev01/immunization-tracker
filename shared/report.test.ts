import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, lastMonths } from './report';
import type { Dose, Patient } from './types';

test('lastMonths spans year boundaries, oldest first', () => {
  assert.deepEqual(lastMonths('2026-02-15', 4), ['2025-11', '2025-12', '2026-01', '2026-02']);
});

const patient = (id: string, dob: string, createdAt: string): Patient => ({
  id, firstName: id, lastName: 'X', dob, sex: 'female', guardianName: '', phone: '', address: '', notes: '', createdAt,
});
const dose = (patientId: string, vaccineId: string, dateGiven: string): Dose => ({
  id: `${patientId}-${vaccineId}`, patientId, vaccineId, dateGiven, batchNumber: '', administeredBy: '', notes: '',
});

test('buildReport buckets doses by month and measures timeliness', () => {
  const a = patient('a', '2026-01-01', '2026-01-01T09:00:00Z');
  const b = patient('b', '2025-11-01', '2025-11-01T09:00:00Z'); // registered outside the 3-month range
  const doses = new Map([
    ['a', [dose('a', 'bcg', '2026-01-02'), dose('a', 'penta1', '2026-03-01')]], // on time; 17 days late
    ['b', [dose('b', 'bcg', '2025-11-01'), dose('b', 'penta1', '2026-01-20')]], // outside range; 39 days late
  ]);
  const r = buildReport([a, b], doses, '2026-03-05', 3);

  assert.deepEqual(r.months.map((m) => m.month), ['2026-01', '2026-02', '2026-03']);
  const jan = r.months[0]!;
  assert.equal(jan.dosesGiven, 2);
  assert.equal(jan.onTime, 1);
  assert.equal(jan.onTimeRate, 50);
  assert.equal(jan.registrations, 1);
  assert.equal(r.months[1]!.onTimeRate, null); // no doses in February
  assert.equal(r.months[2]!.dosesGiven, 1);
  assert.equal(r.totals.dosesGiven, 3);
  assert.equal(r.totals.onTimeRate, 33);
  assert.equal(r.totals.medianDelayDays, 17); // delays 1, 17, 39
  assert.equal(r.totals.registrations, 1);
});
