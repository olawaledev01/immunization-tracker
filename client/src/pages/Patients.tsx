import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Download, Search, UserPlus, Users } from 'lucide-react';
import { api } from '../api';
import { useAsync } from '../lib/useAsync';
import { formatAge, formatDate, formatRelative, initials } from '../lib/format';
import { Avatar, EmptyState, ErrorState, Loading, Meter, PageHeader, StatusBadge, UpToDateBadge } from '../components/ui';
import { PatientFormModal } from '../components/PatientFormModal';
import { downloadCsv } from '../lib/download';
import { daysBetween, todayIso } from '../../../shared/dates';
import type { PatientListItem } from '../../../shared/types';

type Filter = 'all' | 'behind' | 'upToDate';
type Sort = 'name' | 'age' | 'coverage';

export function Patients() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim());
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('name');
  const [creating, setCreating] = useState(false);

  const { data, error, loading, reload } = useAsync(() => api.listPatients(deferredQuery), [deferredQuery]);

  const counts = useMemo(() => {
    const list = data ?? [];
    return { all: list.length, behind: list.filter((p) => !p.summary.upToDate).length, upToDate: list.filter((p) => p.summary.upToDate).length };
  }, [data]);

  const rows = useMemo(() => {
    const list = (data ?? []).filter((p) => filter === 'all' || (filter === 'behind' ? !p.summary.upToDate : p.summary.upToDate));
    const by: Record<Sort, (a: PatientListItem, b: PatientListItem) => number> = {
      name: (a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`),
      age: (a, b) => b.dob.localeCompare(a.dob),
      coverage: (a, b) => a.summary.coverage - b.summary.coverage,
    };
    return [...list].sort(by[sort]);
  }, [data, filter, sort]);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  const today = todayIso();

  return (
    <>
      <PageHeader
        title="Patients"
        subtitle="Every registered child and where they are in their schedule"
        actions={
          <>
            <button className="btn-secondary" onClick={() => exportPatients(rows, today)} disabled={rows.length === 0} title="Exports the patients currently shown">
              <Download className="size-4" aria-hidden /> Export CSV
            </button>
            <button className="btn-primary" onClick={() => setCreating(true)}>
              <UserPlus className="size-4" aria-hidden /> Register patient
            </button>
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            type="search"
            className="input pl-9"
            placeholder="Search by name, guardian or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search patients"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Filter">
            {(
              [
                ['all', 'All'],
                ['behind', 'Behind'],
                ['upToDate', 'Up to date'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${filter === key ? 'bg-surface-2 text-ink' : 'text-ink-3 hover:text-ink'}`}
              >
                {label} <span className="text-ink-3 tabular-nums">{counts[key]}</span>
              </button>
            ))}
          </div>
          <select className="input w-auto py-1.5 text-xs" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort by">
            <option value="name">Sort: Name</option>
            <option value="age">Sort: Youngest</option>
            <option value="coverage">Sort: Lowest coverage</option>
          </select>
        </div>
      </div>

      <div className={`card overflow-hidden ${loading && data ? 'opacity-70' : ''}`}>
        {!data ? (
          <Loading />
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title={deferredQuery || filter !== 'all' ? 'No matching patients' : 'No patients yet'}>
            {deferredQuery || filter !== 'all' ? (
              'Try a different search or filter.'
            ) : (
              <button className="btn-primary mt-2" onClick={() => setCreating(true)}>
                <UserPlus className="size-4" /> Register the first patient
              </button>
            )}
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-line bg-surface-2/50">
                <tr>
                  <th className="th">Child</th>
                  <th className="th hidden md:table-cell">Guardian</th>
                  <th className="th hidden sm:table-cell">Next dose</th>
                  <th className="th hidden lg:table-cell w-44">Coverage</th>
                  <th className="th">Status</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((p) => (
                  <tr
                    key={p.id}
                    className="group cursor-pointer hover:bg-surface-2/60"
                    onClick={() => navigate(`/patients/${p.id}`)}
                  >
                    <td className="td">
                      <div className="flex items-center gap-3">
                        <Avatar name={initials(p.firstName, p.lastName)} sex={p.sex} />
                        <div className="min-w-0">
                          <Link
                            to={`/patients/${p.id}`}
                            className="font-medium text-ink group-hover:text-brand"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {p.firstName} {p.lastName}
                          </Link>
                          <p className="text-xs text-ink-3">
                            {formatAge(p.dob, today)} · <span className="capitalize">{p.sex}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="td hidden md:table-cell">
                      <p className="text-ink">{p.guardianName || <span className="text-ink-3">n/a</span>}</p>
                      <p className="text-xs text-ink-3 tabular-nums">{p.phone}</p>
                    </td>
                    <td className="td hidden sm:table-cell">
                      {p.nextDue ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-ink">
                            {p.nextDue.vaccineName}{' '}
                            <span className="text-xs text-ink-3">· {formatDate(p.nextDue.dueDate)}</span>
                          </span>
                          {p.nextDue.status === 'upcoming' ? (
                            <span className="text-xs text-ink-3">{formatRelative(daysBetween(today, p.nextDue.dueDate))}</span>
                          ) : (
                            <StatusBadge status={p.nextDue.status} />
                          )}
                        </div>
                      ) : (
                        <span className="text-ink-3">Schedule complete</span>
                      )}
                    </td>
                    <td className="td hidden lg:table-cell">
                      <Meter value={p.summary.coverage} label={`Coverage for ${p.firstName} ${p.lastName}`} />
                    </td>
                    <td className="td">
                      <UpToDateBadge upToDate={p.summary.upToDate} />
                    </td>
                    <td className="pr-3 text-ink-3">
                      <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PatientFormModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(p) => {
          setCreating(false);
          navigate(`/patients/${p.id}`);
        }}
      />
    </>
  );
}

function exportPatients(rows: readonly PatientListItem[], today: string) {
  downloadCsv(
    'patients',
    ['First name', 'Last name', 'Sex', 'Date of birth', 'Age', 'Guardian', 'Phone', 'Address', 'Doses given', 'Overdue doses', 'Coverage %', 'Up to date', 'Next dose', 'Next due date'],
    rows.map((p) => [
      p.firstName,
      p.lastName,
      p.sex,
      p.dob,
      formatAge(p.dob, today),
      p.guardianName,
      p.phone,
      p.address,
      p.summary.completed,
      p.summary.overdue,
      p.summary.coverage,
      p.summary.upToDate ? 'Yes' : 'No',
      p.nextDue?.vaccineName ?? '',
      p.nextDue?.dueDate ?? '',
    ]),
  );
}
