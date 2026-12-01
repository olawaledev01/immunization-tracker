// Domain types shared by the API server and the React client.

export type Sex = 'female' | 'male';

export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  dob: string; // YYYY-MM-DD
  sex: Sex;
  guardianName: string;
  phone: string;
  address: string;
  notes: string;
  createdAt: string; // ISO timestamp
}

export type PatientInput = Omit<Patient, 'id' | 'createdAt'>;

export interface Dose {
  id: string;
  patientId: string;
  vaccineId: string;
  dateGiven: string; // YYYY-MM-DD
  batchNumber: string;
  administeredBy: string;
  notes: string;
}

export type DoseInput = Omit<Dose, 'id' | 'patientId'>;

export interface Vaccine {
  id: string;
  name: string;
  shortName: string;
  disease: string;
  route: 'Oral' | 'Intradermal' | 'Intramuscular' | 'Subcutaneous';
  ageDays: number;
  milestone: Milestone;
  /** Doses in the same series (e.g. 'penta') must be spaced at least `minIntervalDays` apart. */
  series: string | null;
  minIntervalDays: number;
  /** Oldest age (in days) at which the dose may still be given; null = no limit. */
  maxAgeDays: number | null;
}

export type Milestone = 'Birth' | '6 weeks' | '10 weeks' | '14 weeks' | '6 months' | '9 months' | '15 months';

export type DoseStatus = 'completed' | 'overdue' | 'due' | 'upcoming' | 'missed';

export interface ScheduleItem {
  vaccine: Vaccine;
  /** Date the dose is due by age alone (date of birth + recommended age). */
  scheduledDate: string;
  /**
   * Actual due date. Equal to `scheduledDate` unless an earlier dose in the same
   * series was late, in which case it is pushed back to respect the minimum interval.
   */
  dueDate: string;
  /** Last date the dose may be given (age limit), or null if there is none. */
  lastDate: string | null;
  daysUntilDue: number;
  status: DoseStatus;
  dose: Dose | null;
  /** Days the dose was given after its due date (only set for completed doses). */
  daysLate: number | null;
}

export interface ScheduleSummary {
  completed: number;
  overdue: number;
  due: number;
  upcoming: number;
  /** Doses no longer given because the child is past the age limit. */
  missed: number;
  total: number;
  /** Completed doses as a percentage of doses that are already due. */
  coverage: number;
  /** True when every dose that is due has been given. */
  upToDate: boolean;
}

export interface PatientListItem extends Patient {
  summary: ScheduleSummary;
  nextDue: { vaccineName: string; dueDate: string; status: DoseStatus } | null;
}

export interface PatientDetail extends Patient {
  schedule: ScheduleItem[];
  summary: ScheduleSummary;
}

export interface WorklistItem {
  patientId: string;
  patientName: string;
  guardianName: string;
  phone: string;
  vaccineId: string;
  vaccineName: string;
  dueDate: string;
  daysUntilDue: number;
  status: Extract<DoseStatus, 'overdue' | 'due'>;
}

export interface VaccineCoverage {
  vaccineId: string;
  vaccineName: string;
  eligible: number;
  vaccinated: number;
  coverage: number;
}

export interface DashboardData {
  totals: {
    patients: number;
    upToDate: number;
    overdueDoses: number;
    dueSoonDoses: number;
    dosesGiven: number;
    dosesThisMonth: number;
    coverage: number;
  };
  coverageByVaccine: VaccineCoverage[];
  worklist: WorklistItem[];
}

export interface ApiError {
  error: string;
  fieldErrors?: Record<string, string>;
}

export interface MonthlyReportRow {
  /** Calendar month, YYYY-MM. */
  month: string;
  dosesGiven: number;
  /** Doses given within ON_TIME_DAYS of their due date. */
  onTime: number;
  /** onTime / dosesGiven as a percentage, or null when no doses were given. */
  onTimeRate: number | null;
  registrations: number;
}

export interface ReportData {
  months: MonthlyReportRow[];
  totals: {
    dosesGiven: number;
    onTimeRate: number | null;
    /** Median days between due date and date given, over doses in the range. */
    medianDelayDays: number | null;
    registrations: number;
  };
  onTimeDays: number;
}
