import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Dose, DoseInput, Patient, PatientInput } from '../shared/types';

type Row = Record<string, unknown>;

const SCHEMA = `
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS patients (
    id            TEXT PRIMARY KEY,
    first_name    TEXT NOT NULL,
    last_name     TEXT NOT NULL,
    dob           TEXT NOT NULL,
    sex           TEXT NOT NULL CHECK (sex IN ('female', 'male')),
    guardian_name TEXT NOT NULL DEFAULT '',
    phone         TEXT NOT NULL DEFAULT '',
    address       TEXT NOT NULL DEFAULT '',
    notes         TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS doses (
    id              TEXT PRIMARY KEY,
    patient_id      TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    vaccine_id      TEXT NOT NULL,
    date_given      TEXT NOT NULL,
    batch_number    TEXT NOT NULL DEFAULT '',
    administered_by TEXT NOT NULL DEFAULT '',
    notes           TEXT NOT NULL DEFAULT '',
    UNIQUE (patient_id, vaccine_id)
  );

  CREATE INDEX IF NOT EXISTS idx_doses_patient ON doses(patient_id);
`;

const toPatient = (r: Row): Patient => ({
  id: String(r.id),
  firstName: String(r.first_name),
  lastName: String(r.last_name),
  dob: String(r.dob),
  sex: r.sex as Patient['sex'],
  guardianName: String(r.guardian_name),
  phone: String(r.phone),
  address: String(r.address),
  notes: String(r.notes),
  createdAt: String(r.created_at),
});

const toDose = (r: Row): Dose => ({
  id: String(r.id),
  patientId: String(r.patient_id),
  vaccineId: String(r.vaccine_id),
  dateGiven: String(r.date_given),
  batchNumber: String(r.batch_number),
  administeredBy: String(r.administered_by),
  notes: String(r.notes),
});

/** Data access for patients and doses, backed by SQLite (Node's built-in node:sqlite). */
export class Repository {
  private readonly db: DatabaseSync;

  /** @param file Path to the database file, or ':memory:' for tests. */
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(SCHEMA);
  }

  close(): void {
    this.db.close();
  }

  // ---- patients ----

  listPatients(): Patient[] {
    return this.db
      .prepare('SELECT * FROM patients ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE')
      .all()
      .map(toPatient);
  }

  getPatient(id: string): Patient | null {
    const row = this.db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    return row ? toPatient(row) : null;
  }

  createPatient(input: PatientInput, createdAt = new Date().toISOString()): Patient {
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO patients (id, first_name, last_name, dob, sex, guardian_name, phone, address, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(id, input.firstName, input.lastName, input.dob, input.sex, input.guardianName, input.phone, input.address, input.notes, createdAt);
    return this.getPatient(id)!;
  }

  updatePatient(id: string, input: PatientInput): Patient | null {
    const result = this.db
      .prepare(
        `UPDATE patients SET first_name = ?, last_name = ?, dob = ?, sex = ?, guardian_name = ?, phone = ?, address = ?, notes = ?
         WHERE id = ?`,
      )
      .run(input.firstName, input.lastName, input.dob, input.sex, input.guardianName, input.phone, input.address, input.notes, id);
    return result.changes ? this.getPatient(id) : null;
  }

  deletePatient(id: string): boolean {
    return this.db.prepare('DELETE FROM patients WHERE id = ?').run(id).changes > 0;
  }

  // ---- doses ----

  listDoses(patientId?: string): Dose[] {
    const stmt = patientId
      ? this.db.prepare('SELECT * FROM doses WHERE patient_id = ?')
      : this.db.prepare('SELECT * FROM doses');
    return (patientId ? stmt.all(patientId) : stmt.all()).map(toDose);
  }

  /** Records a dose. If the vaccine was already recorded for this patient, the record is replaced. */
  upsertDose(patientId: string, input: DoseInput): Dose {
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO doses (id, patient_id, vaccine_id, date_given, batch_number, administered_by, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (patient_id, vaccine_id) DO UPDATE SET
           date_given = excluded.date_given,
           batch_number = excluded.batch_number,
           administered_by = excluded.administered_by,
           notes = excluded.notes`,
      )
      .run(id, patientId, input.vaccineId, input.dateGiven, input.batchNumber, input.administeredBy, input.notes);
    const row = this.db.prepare('SELECT * FROM doses WHERE patient_id = ? AND vaccine_id = ?').get(patientId, input.vaccineId);
    return toDose(row!);
  }

  deleteDose(patientId: string, doseId: string): boolean {
    return this.db.prepare('DELETE FROM doses WHERE id = ? AND patient_id = ?').run(doseId, patientId).changes > 0;
  }

  /** Runs `fn` inside a transaction. */
  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}
