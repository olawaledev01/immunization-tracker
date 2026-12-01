import express, { type NextFunction, type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Repository } from './db';
import { doseSchema, fieldErrors, patientSchema } from './validation';
import { buildSchedule, summarize, validateDoseTiming } from '../shared/schedule';
import { daysBetween, todayIso } from '../shared/dates';
import { VACCINES } from '../shared/vaccines';
import { buildReport } from '../shared/report';
import type {
  ApiError,
  DashboardData,
  Dose,
  Patient,
  PatientDetail,
  PatientListItem,
  VaccineCoverage,
  WorklistItem,
} from '../shared/types';

export interface AppOptions {
  /** Directory with the built React client, served in production. */
  staticDir?: string;
  /** Overrides "today", for tests. */
  today?: () => string;
}

const sendError = (res: Response, status: number, body: ApiError) => res.status(status).json(body);

export function createApp(repo: Repository, options: AppOptions = {}) {
  const today = options.today ?? (() => todayIso());
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  const findPatient = (req: Request, res: Response): Patient | null => {
    const patient = repo.getPatient(String(req.params.id));
    if (!patient) sendError(res, 404, { error: 'Patient not found' });
    return patient;
  };

  const groupDoses = (): Map<string, Dose[]> => {
    const map = new Map<string, Dose[]>();
    for (const d of repo.listDoses()) {
      const list = map.get(d.patientId);
      if (list) list.push(d);
      else map.set(d.patientId, [d]);
    }
    return map;
  };

  // ---------- reference data ----------

  app.get('/api/vaccines', (_req, res) => {
    res.json(VACCINES);
  });

  // ---------- patients ----------

  app.get('/api/patients', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase();
    const now = today();
    const dosesByPatient = groupDoses();

    const items: PatientListItem[] = repo
      .listPatients()
      .filter((p) => !q || [p.firstName, p.lastName, p.guardianName, p.phone].join(' ').toLowerCase().includes(q))
      .map((p) => {
        const schedule = buildSchedule(p, dosesByPatient.get(p.id) ?? [], now);
        // Soonest dose still to give. Catch-up can reorder due dates, so sort rather than take the first.
        const next = schedule
          .filter((s) => s.status !== 'completed' && s.status !== 'missed')
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
        return {
          ...p,
          summary: summarize(schedule),
          nextDue: next ? { vaccineName: next.vaccine.shortName, dueDate: next.dueDate, status: next.status } : null,
        };
      });
    res.json(items);
  });

  app.post('/api/patients', (req, res) => {
    const parsed = patientSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: fieldErrors(parsed.error) });
    if (parsed.data.dob > today()) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: { dob: 'Date of birth cannot be in the future' } });
    res.status(201).json(repo.createPatient(parsed.data));
  });

  app.get('/api/patients/:id', (req, res) => {
    const patient = findPatient(req, res);
    if (!patient) return;
    const schedule = buildSchedule(patient, repo.listDoses(patient.id), today());
    const detail: PatientDetail = { ...patient, schedule, summary: summarize(schedule) };
    res.json(detail);
  });

  app.put('/api/patients/:id', (req, res) => {
    const patient = findPatient(req, res);
    if (!patient) return;
    const parsed = patientSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: fieldErrors(parsed.error) });
    if (parsed.data.dob > today()) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: { dob: 'Date of birth cannot be in the future' } });
    const earliestDose = repo.listDoses(patient.id).map((d) => d.dateGiven).sort()[0];
    if (earliestDose && parsed.data.dob > earliestDose) {
      return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: { dob: `A dose is recorded on ${earliestDose}, before this date of birth` } });
    }
    res.json(repo.updatePatient(patient.id, parsed.data));
  });

  app.delete('/api/patients/:id', (req, res) => {
    const patient = findPatient(req, res);
    if (!patient) return;
    repo.deletePatient(patient.id);
    res.status(204).end();
  });

  // ---------- doses ----------

  app.post('/api/patients/:id/doses', (req, res) => {
    const patient = findPatient(req, res);
    if (!patient) return;
    const parsed = doseSchema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: fieldErrors(parsed.error) });
    const { dateGiven } = parsed.data;
    if (dateGiven > today()) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: { dateGiven: 'Date given cannot be in the future' } });
    if (dateGiven < patient.dob) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: { dateGiven: 'Date given cannot be before date of birth' } });
    const timingError = validateDoseTiming(patient, repo.listDoses(patient.id), parsed.data.vaccineId, dateGiven);
    if (timingError) return sendError(res, 400, { error: 'Please fix the highlighted fields', fieldErrors: { dateGiven: timingError } });
    res.status(201).json(repo.upsertDose(patient.id, parsed.data));
  });

  app.delete('/api/patients/:id/doses/:doseId', (req, res) => {
    const patient = findPatient(req, res);
    if (!patient) return;
    if (!repo.deleteDose(patient.id, String(req.params.doseId))) return sendError(res, 404, { error: 'Dose not found' });
    res.status(204).end();
  });

  // ---------- dashboard ----------

  app.get('/api/dashboard', (_req, res) => {
    const now = today();
    const monthStart = now.slice(0, 8) + '01';
    const dosesByPatient = groupDoses();
    const patients = repo.listPatients();

    const worklist: WorklistItem[] = [];
    const coverage = new Map(VACCINES.map((v) => [v.id, { eligible: 0, vaccinated: 0 }]));
    let upToDate = 0;
    let dosesGiven = 0;
    let dosesThisMonth = 0;
    let completedDue = 0;
    let dueSoFar = 0;

    for (const p of patients) {
      const doses = dosesByPatient.get(p.id) ?? [];
      const schedule = buildSchedule(p, doses, now);
      const summary = summarize(schedule);
      if (summary.upToDate) upToDate++;
      dosesGiven += doses.length;
      dosesThisMonth += doses.filter((d) => d.dateGiven >= monthStart && d.dateGiven <= now).length;

      for (const item of schedule) {
        const isDue = item.daysUntilDue <= 0 || item.status === 'missed';
        const c = coverage.get(item.vaccine.id)!;
        if (isDue) {
          c.eligible++;
          dueSoFar++;
          if (item.dose) {
            c.vaccinated++;
            completedDue++;
          }
        }
        if (item.status === 'overdue' || item.status === 'due') {
          worklist.push({
            patientId: p.id,
            patientName: `${p.firstName} ${p.lastName}`,
            guardianName: p.guardianName,
            phone: p.phone,
            vaccineId: item.vaccine.id,
            vaccineName: item.vaccine.shortName,
            dueDate: item.dueDate,
            daysUntilDue: daysBetween(now, item.dueDate),
            status: item.status,
          });
        }
      }
    }

    worklist.sort((a, b) => a.daysUntilDue - b.daysUntilDue || a.patientName.localeCompare(b.patientName));

    const coverageByVaccine: VaccineCoverage[] = VACCINES.map((v) => {
      const c = coverage.get(v.id)!;
      return {
        vaccineId: v.id,
        vaccineName: v.shortName,
        eligible: c.eligible,
        vaccinated: c.vaccinated,
        coverage: c.eligible ? Math.round((c.vaccinated / c.eligible) * 100) : 0,
      };
    });

    const body: DashboardData = {
      totals: {
        patients: patients.length,
        upToDate,
        overdueDoses: worklist.filter((w) => w.status === 'overdue').length,
        dueSoonDoses: worklist.filter((w) => w.status === 'due').length,
        dosesGiven,
        dosesThisMonth,
        coverage: dueSoFar ? Math.round((completedDue / dueSoFar) * 100) : 0,
      },
      coverageByVaccine,
      worklist,
    };
    res.json(body);
  });

  // ---------- reports ----------

  app.get('/api/reports', (req, res) => {
    const months = Number(req.query.months ?? 12);
    if (![6, 12, 24].includes(months)) return sendError(res, 400, { error: 'months must be 6, 12 or 24' });
    res.json(buildReport(repo.listPatients(), groupDoses(), today(), months));
  });

  app.use('/api', (_req, res) => sendError(res, 404, { error: 'Not found' }));

  // ---------- built client (production) ----------

  if (options.staticDir && existsSync(options.staticDir)) {
    const dir = options.staticDir;
    app.use(express.static(dir));
    app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(join(dir, 'index.html')));
  }

  // ---------- errors ----------

  app.use((err: Error & { type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') return sendError(res, 400, { error: 'Invalid JSON body' });
    console.error(err);
    sendError(res, 500, { error: 'Something went wrong' });
  });

  return app;
}
