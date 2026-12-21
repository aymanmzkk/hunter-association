import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { Content, TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import { loadLogoDataUrl } from '../components/Brand';
import { chartHasData, chartToImage } from './charts';
import type { ReportColumn, ReportResult } from '../types';

// pdfmake 0.3: register the bundled Roboto virtual file system once.
(pdfMake as unknown as { addVirtualFileSystem: (v: unknown) => void }).addVirtualFileSystem(pdfFonts);

const GOLD = '#c52038', INK = '#0b0b0d', MUTED = '#6b6763', RULE = '#d6d3cf', STRIPE = '#f5f4f2';

export function formatCell(v: string | number | null | undefined, col: ReportColumn) {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'number') return col.format === 'jenny' ? `${v.toLocaleString('en-US')}` : v.toLocaleString('en-US');
  return String(v);
}

const fmtGenerated = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Builds the pdfmake document. Structure required by UD5:
 *  - Header (every page): crest, Association name, report title, generation date
 *  - Body: applied filters, summary figures, charts, numbered tables with totals
 *  - Footer (every page): "Page X of Y", generation date, Association identification
 * Tables repeat their header row on each page (headerRows: 1) and rows never split (dontBreakRows).
 */
export function buildDocDefinition(r: ReportResult, associationName = 'Hunter Association', logo?: string): TDocumentDefinitions {
  const generated = fmtGenerated(r.generatedAt);
  const landscape = r.tables.some((t) => t.columns.length >= 8);
  const body: Content[] = [];

  // Report title block
  body.push({ text: r.title, style: 'title' });
  body.push({ text: r.subtitle, style: 'subtitle', margin: [0, 2, 0, 10] });

  // Applied filters
  body.push({
    table: { widths: ['auto', '*'], body: [[{ text: 'APPLIED FILTERS', style: 'eyebrow', colSpan: 2, border: [false, false, false, true] }, {}], ...r.filters.map((f) => [{ text: f.label, style: 'filterLabel' }, { text: f.value, style: 'filterValue' }])] },
    layout: { hLineColor: () => RULE, vLineWidth: () => 0, hLineWidth: (i: number) => (i === 1 ? 0.8 : 0), paddingTop: () => 3, paddingBottom: () => 3 },
    margin: [0, 0, 0, 12],
  });

  // Summary figures — rendered as a grid of "tiles"
  const perRow = 4;
  const tiles = r.summary.map((s) => ({
    stack: [{ text: s.label.toUpperCase(), style: 'eyebrow' }, { text: String(s.value), style: 'kpi' }, ...(s.hint ? [{ text: s.hint, style: 'hint' }] : [])],
    fillColor: STRIPE, margin: [6, 6, 6, 6] as [number, number, number, number],
  }));
  const tileRows: TableCell[][] = [];
  for (let i = 0; i < tiles.length; i += perRow) {
    const row: TableCell[] = tiles.slice(i, i + perRow);
    while (row.length < perRow) row.push({ text: '' });
    tileRows.push(row);
  }
  body.push({ text: 'Summary', style: 'h2' });
  body.push({ table: { widths: Array(perRow).fill('*'), body: tileRows }, layout: { hLineColor: () => '#fff', vLineColor: () => '#fff', hLineWidth: () => 4, vLineWidth: () => 4 }, margin: [-4, 0, -4, 10] });

  if (r.highlights?.length) {
    body.push({ text: 'Highlights', style: 'h2' });
    body.push({ ul: r.highlights.map((h) => ({ text: h, margin: [0, 1, 0, 1] })), fontSize: 9.5, color: INK, margin: [0, 0, 0, 10] });
  }

  if (r.recordCount === 0) {
    body.push({ text: 'No records match the selected filters.', style: 'empty', margin: [0, 30, 0, 30] });
  } else {
    // Charts (built from the same dataset as the tables)
    const charts = r.charts.filter(chartHasData);
    if (charts.length) {
      // Charts are drawn at 620×300 CSS px with a 2× pixel ratio, so labels stay legible once scaled into the page.
      const width = landscape ? 330 : 245;
      const cells = charts.map((c) => ({ stack: [{ text: c.title, style: 'chartTitle' }, { image: chartToImage(c, 620, 300), width }] }));
      for (let i = 0; i < cells.length; i += 2) {
        const row = { columns: [cells[i], cells[i + 1] ?? { text: '' }], columnGap: 16 };
        // The section heading travels with the first chart row so it is never orphaned at a page bottom.
        body.push({ stack: i === 0 ? [{ text: 'Charts', style: 'h2' }, row] : [row], unbreakable: true, margin: [0, 0, 0, 10] } as Content);
      }
    }

    // Tables
    r.tables.forEach((t, ti) => {
      const header: TableCell[] = [{ text: 'Nº', style: 'th', alignment: 'right' }, ...t.columns.map((c) => ({ text: c.label, style: 'th', alignment: c.align ?? 'left' }))];
      const rows: TableCell[][] = t.rows.map((row, i) => [
        { text: String(i + 1), style: 'rowNo' },
        ...t.columns.map((c) => ({ text: formatCell(row[c.key], c), alignment: c.align ?? 'left', style: 'td' })),
      ]);
      if (t.totals) {
        rows.push([{ text: '', style: 'total' }, ...t.columns.map((c, i) => ({ text: t.totals![c.key] !== undefined ? formatCell(t.totals![c.key], c) : i === 0 ? 'TOTAL' : '', style: 'total', alignment: c.align ?? 'left' }))]);
      }
      body.push({ text: t.title ?? `Detailed records (${t.rows.length})`, style: 'h2', headlineLevel: 1 });
      body.push({
        table: { headerRows: 1, keepWithHeaderRows: 1, dontBreakRows: true, widths: ['auto', ...t.columns.map((c) => c.width ?? 'auto')], body: [header, ...rows] },
        layout: {
          fillColor: (i: number) => (i === 0 ? '#0b0b0d' : t.totals && i === rows.length ? '#ecebe8' : i % 2 === 0 ? STRIPE : null),
          hLineColor: () => RULE, vLineWidth: () => 0, hLineWidth: (i: number, node: { table: { body: unknown[] } }) => (i === 0 || i === node.table.body.length ? 0 : 0.5),
          paddingTop: () => 4, paddingBottom: () => 4, paddingLeft: () => 5, paddingRight: () => 5,
        },
        margin: [0, 0, 0, 14],
      });
    });
  }

  return {
    pageSize: 'A4',
    pageOrientation: landscape ? 'landscape' : 'portrait',
    pageMargins: [40, 78, 40, 52],
    info: { title: r.title, author: associationName, subject: r.subtitle, creator: `${associationName} Registry System` },
    header: () => ({
      margin: [40, 22, 40, 0],
      stack: [
        {
          columns: [
            logo ? { image: logo, width: 42 } : { text: '', width: 42 },
            { stack: [{ text: associationName.toUpperCase(), style: 'brand' }, { text: 'OFFICIAL REPORT · REGISTRY 287', style: 'brandSub' }], margin: [8, 2, 0, 0] },
            { stack: [{ text: r.title, style: 'headerTitle' }, { text: `Generated ${generated}`, style: 'headerDate' }], alignment: 'right' },
          ],
        },
        { canvas: [{ type: 'line', x1: 0, y1: 8, x2: landscape ? 762 : 515, y2: 8, lineWidth: 1, lineColor: GOLD }] },
      ],
    }),
    footer: (page: number, pages: number) => ({
      margin: [40, 14, 40, 0],
      columns: [
        { text: `${associationName} — Internal document. Confidential.`, style: 'footer' },
        { text: `Generated ${generated}`, style: 'footer', alignment: 'center' },
        { text: `Page ${page} of ${pages}`, style: 'footer', alignment: 'right', bold: true },
      ],
    }),
    content: body,
    // Never leave a table heading stranded at the bottom of a page.
    pageBreakBefore: (node, q) => node.headlineLevel === 1 && q.getFollowingNodesOnPage().length < 8,
    defaultStyle: { font: 'Roboto', fontSize: 9, color: INK },
    styles: {
      brand: { fontSize: 10, bold: true, characterSpacing: 1.5, color: INK },
      brandSub: { fontSize: 6.5, color: GOLD, characterSpacing: 1.5, margin: [0, 2, 0, 0] },
      headerTitle: { fontSize: 10, bold: true },
      headerDate: { fontSize: 7.5, color: MUTED, margin: [0, 2, 0, 0] },
      title: { fontSize: 20, bold: true, color: INK, characterSpacing: 0.5 },
      subtitle: { fontSize: 10, color: MUTED },
      h2: { fontSize: 11.5, bold: true, color: GOLD, margin: [0, 6, 0, 6] },
      eyebrow: { fontSize: 6.5, color: MUTED, characterSpacing: 1, bold: true },
      kpi: { fontSize: 15, bold: true, color: INK, margin: [0, 2, 0, 0] },
      hint: { fontSize: 6.5, color: MUTED, margin: [0, 1, 0, 0] },
      filterLabel: { fontSize: 8.5, color: MUTED, bold: true },
      filterValue: { fontSize: 8.5 },
      chartTitle: { fontSize: 9, bold: true, margin: [0, 0, 0, 4] },
      th: { fontSize: 7.5, bold: true, color: '#f2efec', characterSpacing: 0.4 },
      td: { fontSize: 8 },
      rowNo: { fontSize: 7.5, color: MUTED, alignment: 'right' },
      total: { fontSize: 8, bold: true },
      footer: { fontSize: 7, color: MUTED },
      empty: { fontSize: 12, italics: true, color: MUTED, alignment: 'center' },
    },
  };
}

const fileName = (r: ReportResult) => `${r.id}_${r.generatedAt.slice(0, 10)}.pdf`;

export async function downloadPdf(r: ReportResult, name?: string) {
  pdfMake.createPdf(buildDocDefinition(r, name, await loadLogoDataUrl().catch(() => undefined))).download(fileName(r));
}

export async function pdfBlobUrl(r: ReportResult, name?: string) {
  const blob = await pdfMake.createPdf(buildDocDefinition(r, name, await loadLogoDataUrl().catch(() => undefined))).getBlob();
  return URL.createObjectURL(blob);
}

/** Prints the exact PDF (with page numbers) through a hidden iframe — no popup needed. */
export async function printPdf(r: ReportResult, name?: string) {
  const url = await pdfBlobUrl(r, name);
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.src = url;
  document.body.appendChild(frame);
  frame.onload = () => {
    setTimeout(() => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60_000);
    }, 300);
  };
}
