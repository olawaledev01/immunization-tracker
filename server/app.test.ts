import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from './app';
import { Repository } from './db';
import type { DashboardData, Dose, Patient, PatientDetail, PatientListItem } from '../shared/types';

const TODAY = '2026-03-01';
let server: Server;
let base: string;

before(async () => {
  const app = createApp(new Repository(':memory:'), { today: () => TODAY });
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(() => server.close());

async function call<T>(method: string, path: string, body?: unknown): Promise<{ status: number; body: T }> {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: res.status === 204 ? (null as T) : ((await res.json()) as T) };
}

const ada = { firstName: 'Ada', lastName: 'Eze', dob: '2026-01-01', sex: 'female', phone: '+234 801 234 5678' };

test('rejects invalid patients with per-field errors', async () => {
  const res = await call<{ fieldErrors: Record<string, string> }>('POST', '/patients', { firstName: '', dob: '2026-02-30', sex: 'x', phone: 'abc' });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.fieldErrors).sort(), ['dob', 'firstName', 'lastName', 'phone', 'sex']);

  const future = await call<{ fieldErrors: Record<string, string> }>('POST', '/patients', { ...ada, dob: '2026-03-02' });
  assert.equal(future.status, 400);
  assert.ok(future.body.fieldErrors.dob);
});

test('full patient and dose lifecycle', async () => {
  const created = await call<Patient>('POST', '/patients', ada);
  assert.equal(created.status, 201);
  const id = created.body.id;

  // Dose validation
  assert.equal((await call('POST', `/patients/${id}/doses`, { vaccineId: 'nope', dateGiven: '2026-01-02' })).status, 400);
  assert.equal((await call('POST', `/patients/${id}/doses`, { vaccineId: 'bcg', dateGiven: '2025-12-31' })).status, 400);
  assert.equal((await call('POST', `/patients/${id}/doses`, { vaccineId: 'bcg', dateGiven: '2026-03-02' })).status, 400);

  const bcg = await call<Dose>('POST', `/patients/${id}/doses`, { vaccineId: 'bcg', dateGiven: '2026-01-02', batchNumber: 'B1' });
  assert.equal(bcg.status, 201);

  // Recording the same vaccine again replaces the record
  const again = await call<Dose>('POST', `/patients/${id}/doses`, { vaccineId: 'bcg', dateGiven: '2026-01-03', batchNumber: 'B2' });
  assert.equal(again.body.id, bcg.body.id);
  assert.equal(again.body.batchNumber, 'B2');

  const detail = await call<PatientDetail>('GET', `/patients/${id}`);
  const bcgItem = detail.body.schedule.find((s) => s.vaccine.id === 'bcg')!;
  assert.equal(bcgItem.status, 'completed');
  assert.equal(bcgItem.daysLate, 2);
  assert.equal(detail.body.summary.completed, 1);
  assert.equal(detail.body.summary.overdue, 4); // four 6-week doses (due 2026-02-12)
  assert.equal(detail.body.summary.missed, 2); // OPV0 and HepB0 are past their 2-week age limit

  // Can't move DOB after a recorded dose
  const badEdit = await call('PUT', `/patients/${id}`, { ...ada, dob: '2026-01-05' });
  assert.equal(badEdit.status, 400);

  const list = await call<PatientListItem[]>('GET', '/patients?q=eze');
  assert.equal(list.body.length, 1);
  assert.equal(list.body[0]!.nextDue?.vaccineName, 'Penta 1');

  const dash = await call<DashboardData>('GET', '/dashboard');
  assert.equal(dash.body.totals.patients, 1);
  assert.equal(dash.body.totals.overdueDoses, 4);
  assert.equal(dash.body.coverageByVaccine.find((c) => c.vaccineId === 'bcg')!.coverage, 100);
  assert.equal(dash.body.worklist[0]!.status, 'overdue');

  // Catch-up interval is enforced by the API
  assert.equal((await call('POST', `/patients/${id}/doses`, { vaccineId: 'penta1', dateGiven: '2026-02-15' })).status, 201);
  const tooSoon = await call<{ fieldErrors: Record<string, string> }>('POST', `/patients/${id}/doses`, { vaccineId: 'penta2', dateGiven: '2026-02-28' });
  assert.equal(tooSoon.status, 400);
  assert.match(tooSoon.body.fieldErrors.dateGiven!, /at least 28 days after Penta 1/);

  assert.equal((await call('DELETE', `/patients/${id}/doses/${bcg.body.id}`)).status, 204);
  assert.equal((await call('DELETE', `/patients/${id}/doses/${bcg.body.id}`)).status, 404);
  assert.equal((await call('DELETE', `/patients/${id}`)).status, 204);
  assert.equal((await call('GET', `/patients/${id}`)).status, 404);
});

test('unknown API routes and bad JSON return JSON errors', async () => {
  assert.equal((await call('GET', '/nope')).status, 404);
  const res = await fetch(`${base}/patients`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(res.status, 400);
});

test('reports endpoint validates the range and returns monthly rows', async () => {
  assert.equal((await call('GET', '/reports?months=7')).status, 400);
  const res = await call<{ months: { month: string }[] }>('GET', '/reports?months=6');
  assert.equal(res.status, 200);
  assert.equal(res.body.months.length, 6);
  assert.equal(res.body.months.at(-1)!.month, '2026-03');
});
