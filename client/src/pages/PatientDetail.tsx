import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  MapPin,
  Pencil,
  Phone,
  Printer,
  Syringe,
  Trash2,
  User,
} from 'lucide-react';
import { api } from '../api';
import { useAsync } from '../lib/useAsync';
import { formatAge, formatDate, formatRelative, initials } from '../lib/format';
import { Avatar, ErrorState, Loading, StatusBadge, UpToDateBadge } from '../components/ui';
import { ConfirmModal } from '../components/Modal';
import { PatientFormModal } from '../components/PatientFormModal';
import { DoseFormModal, type DoseTarget } from '../components/DoseFormModal';
import { useToast } from '../components/Toast';
import { MILESTONES } from '../../../shared/vaccines';
import type { DoseStatus, PatientDetail as Detail, ScheduleItem } from '../../../shared/types';

export function PatientDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: p, error, reload } = useAsync(() => api.getPatient(id), [id]);

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [undoItem, setUndoItem] = useState<ScheduleItem | null>(null);
  const [doseTarget, setDoseTarget] = useState<DoseTarget | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) {
    return (
      <>
        <BackLink />
        <ErrorState error={error} onRetry={reload} />
      </>
    );
  }
  if (!p) return <Loading />;

  const name = `${p.firstName} ${p.lastName}`;
  const openDose = (item: ScheduleItem) =>
    setDoseTarget({
      patientId: p.id,
      patientName: name,
      patientDob: p.dob,
      vaccineId: item.vaccine.id,
      dueDate: item.dueDate,
      lastDate: item.lastDate,
      existing: item.dose,
    });

  async function deletePatient() {
    setBusy(true);
    try {
      await api.deletePatient(id);
      toast(`${name} deleted`);
      navigate('/patients');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not delete', 'error');
      setBusy(false);
    }
  }

  async function undoDose() {
    if (!undoItem?.dose) return;
    setBusy(true);
    try {
      await api.deleteDose(id, undoItem.dose.id);
      toast(`${undoItem.vaccine.shortName} record removed`);
      setUndoItem(null);
      reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <BackLink />

      <ProfileCard p={p} onEdit={() => setEditing(true)} onDelete={() => setConfirmDelete(true)} />

      <SummaryStrip p={p} />

      <section className="mt-6" aria-labelledby="schedule-title">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="schedule-title" className="text-lg font-semibold text-ink">
              Immunization schedule
            </h2>
            <p className="text-sm text-ink-2">Due dates are calculated from the date of birth ({formatDate(p.dob)})</p>
          </div>
        </div>
        <ol className="relative space-y-4">
          {MILESTONES.map((milestone) => {
            const items = p.schedule.filter((s) => s.vaccine.milestone === milestone);
            if (items.length === 0) return null;
            return <MilestoneGroup key={milestone} milestone={milestone} items={items} onRecord={openDose} onUndo={setUndoItem} />;
          })}
        </ol>
      </section>

      <PatientFormModal
        open={editing}
        patient={p}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          reload();
        }}
      />
      <DoseFormModal
        target={doseTarget}
        onClose={() => setDoseTarget(null)}
        onSaved={() => {
          setDoseTarget(null);
          reload();
        }}
      />
      <ConfirmModal
        open={confirmDelete}
        title="Delete patient?"
        message={
          <>
            This permanently deletes <strong className="text-ink">{name}</strong> and all {p.summary.completed} recorded doses. This can’t be undone.
          </>
        }
        confirmLabel="Delete patient"
        busy={busy}
        onConfirm={deletePatient}
        onClose={() => setConfirmDelete(false)}
      />
      <ConfirmModal
        open={undoItem !== null}
        title="Remove dose record?"
        message={
          undoItem?.dose && (
            <>
              Remove the <strong className="text-ink">{undoItem.vaccine.name}</strong> dose given on {formatDate(undoItem.dose.dateGiven)}? It will show as
              not given again.
            </>
          )
        }
        confirmLabel="Remove record"
        busy={busy}
        onConfirm={undoDose}
        onClose={() => setUndoItem(null)}
      />
    </>
  );
}

function BackLink() {
  return (
    <Link to="/patients" className="no-print mb-4 inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
      <ArrowLeft className="size-4" aria-hidden /> All patients
    </Link>
  );
}

function ProfileCard({ p, onEdit, onDelete }: { p: Detail; onEdit: () => void; onDelete: () => void }) {
  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-start gap-5">
        <Avatar name={initials(p.firstName, p.lastName)} sex={p.sex} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">
              {p.firstName} {p.lastName}
            </h1>
            <UpToDateBadge upToDate={p.summary.upToDate} />
          </div>
          <p className="mt-1 text-sm text-ink-2">
            {formatAge(p.dob)} old · <span className="capitalize">{p.sex}</span> · Born {formatDate(p.dob)}
          </p>
          <dl className="mt-4 grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
            <Detail icon={User} label="Guardian" value={p.guardianName} />
            <Detail
              icon={Phone}
              label="Phone"
              value={
                p.phone && (
                  <a className="tabular-nums hover:text-brand" href={`tel:${p.phone.replace(/\s/g, '')}`}>
                    {p.phone}
                  </a>
                )
              }
            />
            <Detail icon={MapPin} label="Address" value={p.address} />
            <Detail icon={CalendarDays} label="Registered" value={formatDate(p.createdAt.slice(0, 10))} />
            {p.notes && <Detail icon={FileText} label="Notes" value={p.notes} className="sm:col-span-2" />}
          </dl>
        </div>
        <div className="no-print flex gap-2">
          <button className="btn-secondary" onClick={() => window.print()} title="Print immunization card">
            <Printer className="size-4" aria-hidden /> <span className="hidden sm:inline">Print card</span>
          </button>
          <button className="btn-secondary" onClick={onEdit}>
            <Pencil className="size-4" aria-hidden /> <span className="hidden sm:inline">Edit</span>
          </button>
          <button className="btn-danger" onClick={onDelete} aria-label="Delete patient">
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </section>
  );
}

function Detail({
  icon: Icon,
  label,
  value,
  className = '',
}: {
  icon: typeof User;
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start gap-2.5 ${className}`}>
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden />
      <dt className="sr-only">{label}</dt>
      <dd className="text-ink">{value || <span className="text-ink-3">No {label.toLowerCase()}</span>}</dd>
    </div>
  );
}

/** One segmented bar, the whole schedule split by status, with a legend. */
function SummaryStrip({ p }: { p: Detail }) {
  const s = p.summary;
  const parts: { key: DoseStatus; label: string; value: number; color: string }[] = [
    { key: 'completed', label: 'Given', value: s.completed, color: 'bg-good' },
    { key: 'overdue', label: 'Overdue', value: s.overdue, color: 'bg-critical' },
    { key: 'due', label: 'Due soon', value: s.due, color: 'bg-warning' },
    { key: 'upcoming', label: 'Upcoming', value: s.upcoming, color: 'bg-track' },
    { key: 'missed', label: 'Missed (past age limit)', value: s.missed, color: 'bg-ink-3' },
  ];
  return (
    <section className="card mt-4 p-5" aria-label="Schedule progress">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-ink-2">
          <span className="text-2xl font-semibold text-ink">{s.completed}</span> of {s.total} doses given
        </p>
        <p className="text-sm text-ink-2">
          Coverage of doses due so far: <span className="font-semibold text-ink">{s.coverage}%</span>
        </p>
      </div>
      <div className="mt-3 flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {parts
          .filter((x) => x.value > 0)
          .map((x) => (
            <div key={x.key} className={`${x.color} h-full`} style={{ flexGrow: x.value }} title={`${x.label}: ${x.value}`} />
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-2">
        {parts
          .filter((x) => x.key !== 'missed' || x.value > 0)
          .map((x) => (
          <li key={x.key} className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-sm ${x.color}`} aria-hidden />
            {x.label} <span className="font-medium text-ink tabular-nums">{x.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MilestoneGroup({
  milestone,
  items,
  onRecord,
  onUndo,
}: {
  milestone: string;
  items: ScheduleItem[];
  onRecord: (item: ScheduleItem) => void;
  onUndo: (item: ScheduleItem) => void;
}) {
  const first = items[0]!;
  const allDone = items.every((i) => i.status === 'completed');
  const worst: DoseStatus = (['overdue', 'due', 'upcoming', 'missed', 'completed'] as const).find((st) => items.some((i) => i.status === st)) ?? 'upcoming';
  const dot = { completed: 'bg-good', overdue: 'bg-critical', due: 'bg-warning', upcoming: 'bg-line-strong', missed: 'bg-ink-3' }[worst];

  return (
    <li className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2/50 px-5 py-3">
        <div className="flex items-center gap-2.5">
          <span className={`size-2.5 rounded-full ${dot}`} aria-hidden />
          <h3 className="font-semibold text-ink">{milestone === 'Birth' ? 'At birth' : `${milestone}`}</h3>
          <span className="text-sm text-ink-3">· {formatDate(first.scheduledDate)}</span>
        </div>
        <span className="text-xs text-ink-2">
          {allDone ? 'All given' : `${items.filter((i) => i.status === 'completed').length} of ${items.length} given`}
        </span>
      </div>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.vaccine.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
            <div className="min-w-48 flex-1">
              <p className="font-medium text-ink">{item.vaccine.name}</p>
              <p className="text-xs text-ink-3">
                {item.vaccine.disease} · {item.vaccine.route}
              </p>
            </div>
            <div className="min-w-44 text-sm">
              {item.dose ? (
                <>
                  <p className="text-ink">
                    Given {formatDate(item.dose.dateGiven)}
                    {item.daysLate ? <span className="text-xs text-ink-3"> · {item.daysLate}d late</span> : null}
                  </p>
                  <p className="text-xs text-ink-3">
                    {[item.dose.batchNumber && `Lot ${item.dose.batchNumber}`, item.dose.administeredBy].filter(Boolean).join(' · ') || 'No details'}
                  </p>
                </>
              ) : item.status === 'missed' ? (
                <>
                  <p className="text-ink-2">Not given</p>
                  <p className="text-xs text-ink-3">Past age limit ({formatDate(item.lastDate!)})</p>
                </>
              ) : (
                <>
                  <p className={item.status === 'overdue' ? 'font-medium text-critical-ink' : 'text-ink-2'}>{formatRelative(item.daysUntilDue)}</p>
                  {item.dueDate !== item.scheduledDate && (
                    <p className="text-xs text-ink-3" title="Moved back to keep the minimum gap after the previous dose in this series">
                      Catch-up: due {formatDate(item.dueDate)}
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="w-24">
              <StatusBadge status={item.status} />
            </div>
            <div className="no-print flex w-28 justify-end gap-1">
              {item.dose ? (
                <>
                  <button className="btn-ghost btn-sm" onClick={() => onRecord(item)} aria-label={`Edit ${item.vaccine.shortName} record`}>
                    <Pencil className="size-3.5" />
                  </button>
                  <button className="btn-ghost btn-sm hover:text-critical-ink" onClick={() => onUndo(item)} aria-label={`Remove ${item.vaccine.shortName} record`}>
                    <Trash2 className="size-3.5" />
                  </button>
                </>
              ) : (
                <button className={item.status === 'upcoming' || item.status === 'missed' ? 'btn-secondary btn-sm' : 'btn-primary btn-sm'} onClick={() => onRecord(item)}>
                  <Syringe className="size-3.5" aria-hidden /> Record
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </li>
  );
}
