/**
 * CSV helpers shared by every "Export to Excel" button. The file is prefixed
 * with a UTF-8 BOM so Excel opens Hindi / Devanagari text correctly.
 */
export type CsvCell = string | number | null | undefined;

export function csvEscape(v: CsvCell): string {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  return [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\r\n");
}

/** Build the CSV in the browser and trigger a download. */
export function downloadCsv(filename: string, headers: string[], rows: CsvCell[][]): void {
  const blob = new Blob(["﻿" + toCsv(headers, rows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
