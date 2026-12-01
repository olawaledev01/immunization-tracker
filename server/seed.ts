// Resets the database and fills it with realistic sample data.
// Run: npm run seed
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Repository } from './db';
import { MILESTONES } from '../shared/vaccines';
import { buildSchedule, validateDoseTiming } from '../shared/schedule';
import { addDays, todayIso } from '../shared/dates';
import type { Dose, PatientInput } from '../shared/types';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dbFile = process.env.DB_FILE ?? join(root, 'data', 'immunization.db');
for (const suffix of ['', '-wal', '-shm']) rmSync(dbFile + suffix, { force: true });

const repo = new Repository(dbFile);
const today = todayIso();

// Small deterministic random generator, so every seed run gives the same data.
let state = 42;
const rand = () => ((state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;

const FIRST = {
  female: ['Amara', 'Grace', 'Zainab', 'Chioma', 'Fatima', 'Esther', 'Adaeze', 'Mary', 'Ngozi', 'Aisha', 'Ruth', 'Halima'],
  male: ['Tunde', 'David', 'Ibrahim', 'Emeka', 'Samuel', 'Musa', 'Daniel', 'Chinedu', 'Yusuf', 'John', 'Kelechi', 'Ahmed'],
};
const LAST = ['Okafor', 'Bello', 'Mensah', 'Adeyemi', 'Ibrahim', 'Eze', 'Okonkwo', 'Abubakar', 'Johnson', 'Nwosu', 'Balogun', 'Usman', 'Danjuma', 'Afolabi'];
const GUARDIAN_FIRST = ['Chika', 'Kemi', 'Kofi', 'Funmi', 'Bola', 'Halima', 'Ifeoma', 'Sade', 'Amina', 'Peter', 'Joy', 'Ruth'];
const STREETS = ['Market Road', 'Church Street', 'Station Road', 'Hospital Road', 'School Lane', 'Unity Close'];
const NURSES = ['Nurse A. Adeyemi', 'Nurse B. Okoro', 'Nurse C. Danladi', 'CHEW F. Yusuf'];

// Ages in days, spread across the whole schedule.
const AGES = [3, 12, 30, 47, 58, 75, 88, 101, 120, 150, 185, 220, 260, 280, 300, 340, 400, 430, 470, 520, 600, 700];

// Chance that a family attends each clinic visit. Most families are reliable and a few drop out.
const ADHERENCE = [1, 1, 1, 1, 0.97, 0.95, 0.92, 0.85, 0.7, 0.5];

repo.transaction(() => {
  AGES.forEach((age, i) => {
    const sex = i % 2 === 0 ? 'female' : 'male';
    const lastName = pick(LAST);
    const input: PatientInput = {
      firstName: pick(FIRST[sex]),
      lastName,
      dob: addDays(today, -age),
      sex,
      guardianName: `${pick(GUARDIAN_FIRST)} ${lastName}`,
      phone: `+234 80${Math.floor(rand() * 10)} ${String(Math.floor(rand() * 1e7)).padStart(7, '0').replace(/(\d{3})(\d{4})/, '$1 $2')}`,
      address: `${1 + Math.floor(rand() * 80)} ${pick(STREETS)}`,
      notes: i === 4 ? 'Mild fever after Penta 1. Resolved within 24h.' : '',
    };
    const patient = repo.createPatient(input, new Date(`${input.dob}T09:00:00Z`).toISOString());

    const adherence = pick(ADHERENCE);
    const doses: Dose[] = [];
    // Each milestone is one clinic visit. A family that misses a visit stops coming.
    for (const milestone of MILESTONES) {
      if (rand() > adherence) break;
      const items = buildSchedule(patient, doses, today).filter((s) => s.vaccine.milestone === milestone);
      if (items.length === 0) continue;
      // The visit happens once every dose at this milestone is due (catch-up can push some back).
      const due = items.map((s) => s.dueDate).sort().at(-1)!;
      const visit = addDays(due, Math.floor(rand() * rand() * 12)); // most on time, some a little late
      if (visit > today) break;
      for (const item of items) {
        // Occasionally one vaccine is out of stock on the day.
        if (milestone !== 'Birth' && rand() < 0.04) continue;
        if (validateDoseTiming(patient, doses, item.vaccine.id, visit)) continue;
        doses.push(
          repo.upsertDose(patient.id, {
            vaccineId: item.vaccine.id,
            dateGiven: visit,
            batchNumber: `${item.vaccine.id.toUpperCase()}-${String(Math.floor(rand() * 9000) + 1000)}`,
            administeredBy: pick(NURSES),
            notes: '',
          }),
        );
      }
    }
  });
});

console.log(`Seeded ${AGES.length} patients into ${dbFile}`);
repo.close();
