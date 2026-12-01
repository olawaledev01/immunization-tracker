import { useEffect, useState, type FormEvent } from 'react';
import { Syringe } from 'lucide-react';
import { Modal } from './Modal';
import { Field } from './ui';
import { useToast } from './Toast';
import { api, ApiRequestError } from '../api';
import { formatDate } from '../lib/format';
import { addDays, todayIso } from '../../../shared/dates';
import { GRACE_DAYS, VACCINES_BY_ID } from '../../../shared/vaccines';
import type { Dose, DoseInput } from '../../../shared/types';

const LAST_NURSE_KEY = 'immunitrack:lastAdministeredBy';

export interface DoseTarget {
  patientId: string;
  patientName: string;
  patientDob: string;
  vaccineId: string;
  dueDate: string;
  /** Age limit for this dose, if any. */
  lastDate?: string | null;
  existing?: Dose | null;
}

export function DoseFormModal({
  target,
  onClose,
  onSaved,
}: {
  target: DoseTarget | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<DoseInput>({ vaccineId: '', dateGiven: '', batchNumber: '', administeredBy: '', notes: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    setErrors({});
    const e = target.existing;
    setForm({
      vaccineId: target.vaccineId,
      dateGiven: e?.dateGiven ?? todayIso(),
      batchNumber: e?.batchNumber ?? '',
      administeredBy: e?.administeredBy ?? localStorage.getItem(LAST_NURSE_KEY) ?? '',
      notes: e?.notes ?? '',
    });
  }, [target]);

  const vaccine = target ? VACCINES_BY_ID.get(target.vaccineId) : undefined;
  // Earliest date the dose counts (due date minus the grace period, never before birth).
  const earliest = target ? [addDays(target.dueDate, -GRACE_DAYS), target.patientDob].sort().at(-1)! : undefined;
  const latest = target?.lastDate && target.lastDate < todayIso() ? target.lastDate : todayIso();

  const set = (key: keyof DoseInput, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors(({ [key]: _removed, ...rest }) => rest);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      await api.recordDose(target.patientId, form);
      if (form.administeredBy) localStorage.setItem(LAST_NURSE_KEY, form.administeredBy);
      toast(`${vaccine?.shortName ?? 'Dose'} recorded for ${target.patientName}`);
      onSaved();
    } catch (err) {
      if (err instanceof ApiRequestError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else toast(err instanceof Error ? err.message : 'Could not save', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={target?.existing ? 'Edit dose record' : 'Record dose'}
      description={target?.patientName}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="dose-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save dose'}
          </button>
        </>
      }
    >
      {vaccine && target && (
        <div className="mb-5 flex items-center gap-3 rounded-xl bg-surface-2 p-3.5">
          <span className="grid size-10 place-items-center rounded-lg bg-brand-soft text-brand">
            <Syringe className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-medium text-ink">{vaccine.name}</p>
            <p className="truncate text-xs text-ink-2">
              {vaccine.disease} · {vaccine.route} · due {formatDate(target.dueDate)}
            </p>
          </div>
        </div>
      )}
      <form id="dose-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Date given" error={errors.dateGiven} hint={earliest ? `Valid from ${formatDate(earliest)}${latest !== todayIso() ? ` to ${formatDate(latest)}` : ''}` : undefined}>
          <input
            className="input"
            type="date"
            value={form.dateGiven}
            min={earliest}
            max={latest}
            onChange={(e) => set('dateGiven', e.target.value)}
            aria-invalid={errors.dateGiven ? true : undefined}
          />
        </Field>
        <Field label="Batch / lot number" error={errors.batchNumber}>
          <input className="input" value={form.batchNumber} onChange={(e) => set('batchNumber', e.target.value)} placeholder="e.g. PCV-4821" />
        </Field>
        <Field label="Administered by" error={errors.administeredBy} className="sm:col-span-2">
          <input className="input" value={form.administeredBy} onChange={(e) => set('administeredBy', e.target.value)} placeholder="Name of health worker" />
        </Field>
        <Field label="Notes" error={errors.notes} className="sm:col-span-2" hint="Adverse events following immunization (AEFI), site, etc.">
          <textarea className="input" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        {errors.vaccineId && <p className="text-sm text-critical-ink sm:col-span-2">{errors.vaccineId}</p>}
      </form>
    </Modal>
  );
}
