import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { Field } from './ui';
import { useToast } from './Toast';
import { api, ApiRequestError } from '../api';
import { todayIso } from '../../../shared/dates';
import type { Patient, PatientInput } from '../../../shared/types';

const EMPTY: PatientInput = {
  firstName: '',
  lastName: '',
  dob: '',
  sex: 'female',
  guardianName: '',
  phone: '',
  address: '',
  notes: '',
};

export function PatientFormModal({
  open,
  patient,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** Patient to edit; omit to create a new one. */
  patient?: Patient;
  onClose: () => void;
  onSaved: (patient: Patient) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<PatientInput>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(patient ? { ...EMPTY, ...pickInput(patient) } : EMPTY);
  }, [open, patient]);

  const set = <K extends keyof PatientInput>(key: K, value: PatientInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = patient ? await api.updatePatient(patient.id, form) : await api.createPatient(form);
      toast(patient ? 'Patient updated' : `${saved.firstName} ${saved.lastName} registered`);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else toast(err instanceof Error ? err.message : 'Could not save', 'error');
    } finally {
      setSaving(false);
    }
  }

  const input = (key: keyof PatientInput) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
    'aria-invalid': errors[key] ? true : undefined,
    className: 'input',
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={patient ? 'Edit patient' : 'Register patient'}
      description={patient ? `${patient.firstName} ${patient.lastName}` : 'Add a child to start tracking their immunizations.'}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="patient-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : patient ? 'Save changes' : 'Register patient'}
          </button>
        </>
      }
    >
      <form id="patient-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" error={errors.firstName}>
          <input {...input('firstName')} autoFocus autoComplete="off" />
        </Field>
        <Field label="Last name" error={errors.lastName}>
          <input {...input('lastName')} autoComplete="off" />
        </Field>
        <Field label="Date of birth" error={errors.dob}>
          <input {...input('dob')} type="date" max={todayIso()} />
        </Field>
        <fieldset>
          <legend className="field-label">Sex</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['female', 'male'] as const).map((s) => (
              <label
                key={s}
                className={`flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2 text-sm capitalize transition-colors ${
                  form.sex === s ? 'border-brand bg-brand-soft font-medium text-brand' : 'border-line text-ink-2 hover:bg-surface-2'
                }`}
              >
                <input type="radio" name="sex" value={s} checked={form.sex === s} onChange={() => set('sex', s)} className="sr-only" />
                {s}
              </label>
            ))}
          </div>
          {errors.sex && <span className="mt-1 block text-xs text-critical-ink">{errors.sex}</span>}
        </fieldset>

        <div className="border-t border-line pt-4 sm:col-span-2">
          <p className="text-xs font-medium tracking-wide text-ink-3 uppercase">Caregiver &amp; contact</p>
        </div>
        <Field label="Parent / guardian" error={errors.guardianName}>
          <input {...input('guardianName')} autoComplete="off" />
        </Field>
        <Field label="Phone" error={errors.phone} hint="Used for reminder calls">
          <input {...input('phone')} type="tel" placeholder="+234 801 234 5678" />
        </Field>
        <Field label="Address" error={errors.address} className="sm:col-span-2">
          <input {...input('address')} />
        </Field>
        <Field label="Notes" error={errors.notes} className="sm:col-span-2" hint="Allergies, adverse reactions, special instructions">
          <textarea {...input('notes')} rows={3} />
        </Field>
      </form>
    </Modal>
  );
}

function pickInput(p: Patient): PatientInput {
  const { id: _id, createdAt: _createdAt, ...rest } = p;
  return rest;
}
