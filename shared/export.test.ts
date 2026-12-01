import { test } from 'node:test';
import assert from 'node:assert/strict';
import { csvCell, toCsv } from './csv';
import { groupByPatient, reminderMessage } from './reminder';
import type { WorklistItem } from './types';

test('csv cells are quoted and escaped per RFC 4180', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(42), '42');
});

test('csv neutralises formula injection but leaves phone numbers alone', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell('-2+3'), "'-2+3"); // anything a spreadsheet would evaluate is neutralised
  assert.equal(csvCell('+234 801 234 5678'), '+234 801 234 5678');
});

test('toCsv adds a BOM, header row and CRLF line endings', () => {
  assert.equal(toCsv(['a', 'b'], [[1, 'x']]), '﻿a,b\r\n1,x\r\n');
});

const item = (over: Partial<WorklistItem>): WorklistItem => ({
  patientId: 'p1',
  patientName: 'Amara Okafor',
  guardianName: 'Chika Okafor',
  phone: '+234 801 000 0000',
  vaccineId: 'penta2',
  vaccineName: 'Penta 2',
  dueDate: '2026-03-01',
  daysUntilDue: -5,
  status: 'overdue',
  ...over,
});

test('reminder message lists overdue and due-soon vaccines', () => {
  const msg = reminderMessage(
    [
      item({ vaccineName: 'Penta 2' }),
      item({ vaccineName: 'OPV 2' }),
      item({ vaccineName: 'MCV 1', status: 'due', dueDate: '2026-03-10', daysUntilDue: 4 }),
    ],
    '2026-03-06',
  );
  assert.equal(
    msg,
    'Hello Chika, reminder from the clinic: Amara has missed Penta 2 and OPV 2 and is due for MCV 1 on 10 Mar. ' +
      'Please bring Amara and the vaccination card.',
  );
});

test('reminder message for doses due today, without a guardian name', () => {
  const msg = reminderMessage([item({ guardianName: '', status: 'due', dueDate: '2026-03-06', daysUntilDue: 0 })], '2026-03-06', 'Unity Clinic');
  assert.match(msg, /^Hello, reminder from Unity Clinic: Amara is due for Penta 2 today\./);
});

test('groupByPatient keeps order and groups items', () => {
  const groups = groupByPatient([item({ patientId: 'a' }), item({ patientId: 'b' }), item({ patientId: 'a', vaccineName: 'OPV 2' })]);
  assert.deepEqual([...groups.keys()], ['a', 'b']);
  assert.equal(groups.get('a')!.length, 2);
});

test('reminder message summarises long lists to keep the SMS short', () => {
  const names = ['Penta 2', 'OPV 2', 'PCV 2', 'Rota 2', 'Penta 3', 'OPV 3'];
  const msg = reminderMessage(names.map((vaccineName) => item({ vaccineName })), '2026-03-06');
  assert.match(msg, /Amara has missed 6 vaccinations, including Penta 2, OPV 2 and PCV 2./);
  assert.ok(msg.length <= 160, `message is ${msg.length} chars`);
});
