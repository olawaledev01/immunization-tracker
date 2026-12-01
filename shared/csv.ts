// CSV generation (RFC 4180) with protection against spreadsheet formula injection.

export type CsvValue = string | number | boolean | null | undefined;

// Phone numbers are validated to digits, spaces, (), - and a leading +, so they
// can't form a formula. Leave them alone rather than prefixing an apostrophe.
const PHONE_LIKE = /^\+?[\d\s()-]+$/;

/**
 * Formats one cell. Quotes it when needed, and neutralises values that a
 * spreadsheet would run as a formula (=, +, -, @, tab, CR) by prefixing a quote.
 */
export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s) && !PHONE_LIKE.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: readonly string[], rows: readonly (readonly CsvValue[])[]): string {
  // CRLF line endings and a BOM so Excel opens UTF-8 correctly.
  return '﻿' + [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
