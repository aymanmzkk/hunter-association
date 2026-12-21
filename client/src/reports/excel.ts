import * as XLSX from 'xlsx';
import type { ReportResult } from '../types';

/** Excel export (SheetJS): one "Summary" sheet + one sheet per table, numbered rows. */
export function downloadExcel(r: ReportResult) {
  const wb = XLSX.utils.book_new();
  const summary: (string | number)[][] = [
    [r.title], [r.subtitle], [`Generated ${new Date(r.generatedAt).toLocaleString('en-GB')}`], [],
    ['Applied filters'], ...r.filters.map((f) => [f.label, f.value]), [],
    ['Summary'], ...r.summary.map((s) => [s.label, typeof s.value === 'number' ? s.value : String(s.value)]),
    ...(r.highlights?.length ? [[], ['Highlights'], ...r.highlights.map((h) => [h])] : []),
  ];
  const ws = XLSX.utils.aoa_to_sheet(summary);
  ws['!cols'] = [{ wch: 34 }, { wch: 48 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Summary');

  r.tables.forEach((t, i) => {
    const rows = [['Nº', ...t.columns.map((c) => c.label)], ...t.rows.map((row, n) => [n + 1, ...t.columns.map((c) => row[c.key] ?? '')])];
    if (t.totals) rows.push(['', ...t.columns.map((c, j) => (t.totals![c.key] !== undefined ? t.totals![c.key]! : j === 0 ? 'TOTAL' : ''))]);
    const sheet = XLSX.utils.aoa_to_sheet(rows);
    sheet['!cols'] = [{ wch: 5 }, ...t.columns.map((c) => ({ wch: Math.max(10, c.label.length + 2, ...t.rows.slice(0, 200).map((row) => String(row[c.key] ?? '').length + 1)) }))];
    sheet['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: t.rows.length, c: t.columns.length } }) };
    XLSX.utils.book_append_sheet(wb, sheet, (t.title ?? 'Records').replace(/[\\/?*[\]:]/g, '').slice(0, 28) || `Table ${i + 1}`);
  });
  XLSX.writeFile(wb, `${r.id}_${r.generatedAt.slice(0, 10)}.xlsx`);
}

export function downloadCsv(r: ReportResult) {
  const t = r.tables[0];
  const esc = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [['Nº', ...t.columns.map((c) => c.label)].map(esc).join(','), ...t.rows.map((row, i) => [i + 1, ...t.columns.map((c) => row[c.key])].map(esc).join(','))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `${r.id}_${r.generatedAt.slice(0, 10)}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
