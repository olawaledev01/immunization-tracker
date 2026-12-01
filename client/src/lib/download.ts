import { toCsv, type CsvValue } from '../../../shared/csv';
import { todayIso } from '../../../shared/dates';

/** Downloads a CSV file in the browser. `name` gets today's date appended. */
export function downloadCsv(name: string, headers: readonly string[], rows: readonly (readonly CsvValue[])[]): void {
  const blob = new Blob([toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${todayIso()}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
