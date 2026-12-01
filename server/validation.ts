import { z } from 'zod';
import { isIsoDate } from '../shared/dates';
import { VACCINES_BY_ID } from '../shared/vaccines';

const optionalText = (max: number) => z.string().trim().max(max).default('');

const isoDate = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .refine(isIsoDate, `${label} must be a valid date`);

export const patientSchema = z.object({
  firstName: z.string({ error: 'First name is required' }).trim().min(1, 'First name is required').max(80),
  lastName: z.string({ error: 'Last name is required' }).trim().min(1, 'Last name is required').max(80),
  dob: isoDate('Date of birth'),
  sex: z.enum(['female', 'male'], { error: 'Select a sex' }),
  guardianName: optionalText(120),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((v) => v === '' || /^[+\d][\d\s()-]{5,}$/.test(v), 'Enter a valid phone number')
    .default(''),
  address: optionalText(200),
  notes: optionalText(1000),
});

export const doseSchema = z.object({
  vaccineId: z.string().refine((id) => VACCINES_BY_ID.has(id), 'Unknown vaccine'),
  dateGiven: isoDate('Date given'),
  batchNumber: optionalText(60),
  administeredBy: optionalText(120),
  notes: optionalText(500),
});

/** Turns zod issues into a { field: message } map (the first message per field). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    out[key] ??= issue.message;
  }
  return out;
}
