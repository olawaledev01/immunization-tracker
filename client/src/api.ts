import type {
  ApiError,
  DashboardData,
  Dose,
  DoseInput,
  Patient,
  PatientDetail,
  PatientInput,
  PatientListItem,
  ReportData,
} from '../../shared/types';

export class ApiRequestError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, body: Partial<ApiError>) {
    super(body.error ?? `Request failed (${status})`);
    this.status = status;
    this.fieldErrors = body.fieldErrors ?? {};
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiRequestError(0, { error: 'Cannot reach the server. Is it running?' });
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiRequestError(res.status, data as Partial<ApiError>);
  return data as T;
}

const enc = encodeURIComponent;

export const api = {
  dashboard: () => request<DashboardData>('GET', '/dashboard'),
  report: (months: number) => request<ReportData>('GET', `/reports?months=${months}`),
  listPatients: (q = '') => request<PatientListItem[]>('GET', `/patients?q=${enc(q)}`),
  getPatient: (id: string) => request<PatientDetail>('GET', `/patients/${enc(id)}`),
  createPatient: (input: PatientInput) => request<Patient>('POST', '/patients', input),
  updatePatient: (id: string, input: PatientInput) => request<Patient>('PUT', `/patients/${enc(id)}`, input),
  deletePatient: (id: string) => request<void>('DELETE', `/patients/${enc(id)}`),
  recordDose: (patientId: string, input: DoseInput) => request<Dose>('POST', `/patients/${enc(patientId)}/doses`, input),
  deleteDose: (patientId: string, doseId: string) => request<void>('DELETE', `/patients/${enc(patientId)}/doses/${enc(doseId)}`),
};
