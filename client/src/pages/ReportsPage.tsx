import { useEffect, useRef, useState } from 'react';
import { Chart } from 'chart.js';
import { BarChart3, Download, FileSpreadsheet, FileText, IdCard, Landmark, Loader2, Play, Printer, RotateCcw, Sheet, Swords, Users } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useAuth, useToast } from '../context/AppContext';
import { Button, EmptyState, Field, PageHeader, Panel, Select } from '../components/ui';
import { Crest } from '../components/Brand';
import { chartConfig, chartHasData } from '../reports/charts';
import { downloadPdf, formatCell, printPdf } from '../reports/pdf';
import { downloadCsv, downloadExcel } from '../reports/excel';
import { DIFFICULTIES, LICENSE_STATUS, MISSION_CATEGORIES, MISSION_STATUS, RANKS, SPECIALTIES, STATUS_META } from '../lib/domain';
import { cx } from '../lib/format';
import type { Hunter, ReportChart, ReportResult } from '../types';

type FilterDef = { key: string; label: string; type: 'select' | 'date'; options?: { value: string; label: string }[] };
const opt = (xs: readonly string[], f?: (s: string) => string) => xs.map((x) => ({ value: x, label: f ? f(x) : x }));

const REPORTS: { id: string; title: string; icon: typeof Users; description: string; filters: FilterDef[] }[] = [
  {
    id: 'hunter-activity', title: 'Hunter Activity', icon: Users, description: 'Hunters with completed and active missions, XP and license standing.',
    filters: [
      { key: 'from', label: 'Activity from', type: 'date' }, { key: 'to', label: 'Activity to', type: 'date' },
      { key: 'specialty', label: 'Specialty', type: 'select', options: opt(SPECIALTIES) },
      { key: 'rank', label: 'Rank', type: 'select', options: RANKS.map((r) => ({ value: r.key, label: r.name })) },
      { key: 'license', label: 'License status', type: 'select', options: [...opt(LICENSE_STATUS, (s) => STATUS_META[s].label), { value: 'NONE', label: 'No license' }] },
    ],
  },
  {
    id: 'mission-performance', title: 'Mission Performance', icon: Swords, description: 'Missions, outcomes, completion percentage and rewards distributed.',
    filters: [
      { key: 'from', label: 'Created from', type: 'date' }, { key: 'to', label: 'Created to', type: 'date' },
      { key: 'difficulty', label: 'Difficulty', type: 'select', options: opt(DIFFICULTIES) },
      { key: 'category', label: 'Category', type: 'select', options: opt(MISSION_CATEGORIES) },
      { key: 'status', label: 'Status', type: 'select', options: opt(MISSION_STATUS, (s) => STATUS_META[s].label) },
      { key: 'hunterId', label: 'Assigned Hunter', type: 'select', options: [] },
    ],
  },
  {
    id: 'licenses', title: 'Hunter Licenses', icon: IdCard, description: 'Every license with issue and expiry dates and its current status.',
    filters: [
      { key: 'status', label: 'License status', type: 'select', options: opt(LICENSE_STATUS, (s) => STATUS_META[s].label) },
      { key: 'specialty', label: 'Specialty', type: 'select', options: opt(SPECIALTIES) },
      { key: 'issuedFrom', label: 'Issued from', type: 'date' }, { key: 'issuedTo', label: 'Issued to', type: 'date' },
      { key: 'expiresFrom', label: 'Expires from', type: 'date' }, { key: 'expiresTo', label: 'Expires to', type: 'date' },
    ],
  },
  {
    id: 'overview', title: 'Association Overview', icon: Landmark, description: 'The whole Association: Hunters, missions, licenses, monthly activity and highlights.',
    filters: [{ key: 'from', label: 'Activity from', type: 'date' }, { key: 'to', label: 'Activity to', type: 'date' }],
  },
];

export default function ReportsPage() {
  const toast = useToast();
  const { settings } = useAuth();
  const [reportId, setReportId] = useState(REPORTS[0].id);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ReportResult | null>(null);
  const [busy, setBusy] = useState<'gen' | 'pdf' | 'print' | null>(null);
  const hunters = useAsync(() => api.get<Hunter[]>('/hunters', { sort: 'name' }), []);
  const def = REPORTS.find((r) => r.id === reportId)!;
  const name = settings?.associationName ?? 'Hunter Association';

  function pick(id: string) { setReportId(id); setFilters({}); setResult(null); }

  async function generate() {
    const dates = def.filters.filter((f) => f.type === 'date').map((f) => f.key);
    for (const [a, b] of [['from', 'to'], ['issuedFrom', 'issuedTo'], ['expiresFrom', 'expiresTo']]) {
      if (dates.includes(a) && filters[a] && filters[b] && filters[a] > filters[b]) { toast('error', 'A "from" date is after its "to" date'); return; }
    }
    setBusy('gen');
    try { setResult(await api.get<ReportResult>(`/reports/${reportId}`, filters)); }
    catch (e) { toast('error', (e as Error).message); } finally { setBusy(null); }
  }

  async function exportPdf() { if (!result) return; setBusy('pdf'); try { await downloadPdf(result, name); toast('success', 'PDF exported'); } catch (e) { toast('error', `PDF export failed: ${(e as Error).message}`); } finally { setBusy(null); } }
  async function print() { if (!result) return; setBusy('print'); try { await printPdf(result, name); } catch (e) { toast('error', `Print failed: ${(e as Error).message}`); } finally { setBusy(null); } }

  return (
    <>
      <PageHeader eyebrow="Dossier 07 · Official documents" title="Reports Center" subtitle="Generate official reports from live registry data. Table, totals and charts are always built from the same filtered dataset." />

      <div className="mb-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {REPORTS.map((r, i) => (
          <button key={r.id} onClick={() => pick(r.id)} aria-pressed={reportId === r.id}
            className={cx('panel group relative overflow-hidden p-4 text-left transition cursor-pointer', reportId === r.id ? '!border-gold' : 'hover:border-line-strong')}>
            {reportId === r.id && <span className="absolute inset-x-0 top-0 h-0.5 bg-gold" />}
            <div className="flex items-center gap-3">
              <span className={cx('grid h-10 w-10 place-items-center rounded-lg', reportId === r.id ? 'bg-gold text-gold-ink' : 'bg-surface-2 text-gold')}><r.icon size={18} /></span>
              <div><div className="font-mono text-[10px] text-muted">REPORT {i + 1}</div><div className="display font-bold">{r.title}</div></div>
            </div>
            <p className="mt-2.5 text-[12.5px] text-ink-2">{r.description}</p>
          </button>
        ))}
      </div>

      <Panel title={`Configure · ${def.title} report`} icon={BarChart3} className="mb-5 no-print">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {def.filters.map((f) => (
            <Field key={f.key} label={f.label}>
              {f.type === 'date'
                ? <input type="date" className="input" value={filters[f.key] ?? ''} onChange={(e) => setFilters((x) => ({ ...x, [f.key]: e.target.value }))} />
                : <Select value={filters[f.key] ?? ''} onChange={(v) => setFilters((x) => ({ ...x, [f.key]: v }))} placeholder="All"
                    options={f.key === 'hunterId' ? (hunters.data ?? []).map((h) => ({ value: h.id, label: h.fullName })) : f.options!} />}
            </Field>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button variant="primary" icon={Play} loading={busy === 'gen'} onClick={generate}>Generate report</Button>
          <Button variant="ghost" icon={RotateCcw} onClick={() => { setFilters({}); setResult(null); }}>Reset filters</Button>
          <span className="flex-1" />
          <Button icon={Printer} disabled={!result} loading={busy === 'print'} onClick={print} title="Print the PDF version (with page numbers)">Print</Button>
          <Button icon={Download} disabled={!result} loading={busy === 'pdf'} onClick={exportPdf}>Export PDF</Button>
          <Button icon={FileSpreadsheet} disabled={!result} onClick={() => result && downloadExcel(result)}>Excel</Button>
          <Button icon={Sheet} disabled={!result} onClick={() => result && downloadCsv(result)}>CSV</Button>
        </div>
      </Panel>

      {busy === 'gen' && !result ? (
        <div className="panel grid place-items-center py-20 text-muted"><Loader2 className="animate-spin text-gold" /><span className="eyebrow mt-3">Compiling report…</span></div>
      ) : result ? <ReportPreview r={result} name={name} /> : (
        <Panel><EmptyState icon={FileText} title="No report generated yet" message="Choose a report, set the filters you need and press Generate. You can then preview, print or export it." /></Panel>
      )}
    </>
  );
}

/** On-screen preview: a paper sheet mirroring the PDF layout (header · body · footer). */
function ReportPreview({ r, name }: { r: ReportResult; name: string }) {
  const generated = new Date(r.generatedAt).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const charts = r.charts.filter(chartHasData);
  return (
    <div className="animate-rise mx-auto max-w-[1120px] rounded-md bg-[#fffdf8] text-[#0b0b0d] shadow-[0_30px_60px_-30px_rgba(0,0,0,.6)] ring-1 ring-black/10" style={{ colorScheme: 'light' }}>
      {/* Header */}
      <header className="flex items-center justify-between gap-4 border-b-2 border-[#c52038] px-10 pt-8 pb-4">
        <div className="flex items-center gap-3">
          <Crest size={34} tone="onLight" />
          <div><div className="font-display text-[14px] font-bold tracking-[0.18em]">{name.toUpperCase()}</div><div className="font-mono text-[9px] tracking-[0.25em] text-[#c52038]">OFFICIAL REPORT · REGISTRY 287</div></div>
        </div>
        <div className="text-right"><div className="text-[13px] font-bold">{r.title}</div><div className="text-[11px] text-[#6b6763]">Generated {generated}</div></div>
      </header>

      <div className="px-10 py-7">
        <h2 className="font-display text-[26px] font-bold">{r.title}</h2>
        <p className="text-[13px] text-[#6b6763]">{r.subtitle}</p>

        <div className="mt-5 rounded-md border border-[#e2e0dc]">
          <div className="border-b border-[#e2e0dc] px-4 py-2 font-mono text-[10px] font-bold tracking-[0.2em] text-[#6b6763]">APPLIED FILTERS</div>
          <dl className="grid gap-x-6 gap-y-1 px-4 py-3 text-[12.5px] sm:grid-cols-2">
            {r.filters.map((f) => <div key={f.label} className="flex gap-2"><dt className="font-semibold text-[#6b6763]">{f.label}:</dt><dd>{f.value}</dd></div>)}
          </dl>
        </div>

        <h3 className="mt-6 mb-2 text-[14px] font-bold text-[#c52038]">Summary</h3>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {r.summary.map((s) => (
            <div key={s.label} className="rounded-md bg-[#f5f4f2] px-3 py-2.5" title={s.hint}>
              <div className="font-mono text-[9px] font-bold uppercase tracking-[0.15em] text-[#6b6763]">{s.label}</div>
              <div className="mt-0.5 text-[19px] font-bold tabular-nums">{s.value}</div>
              {s.hint && <div className="text-[10px] text-[#8a8580]">{s.hint}</div>}
            </div>
          ))}
        </div>

        {r.highlights?.length ? (<><h3 className="mt-6 mb-2 text-[14px] font-bold text-[#c52038]">Highlights</h3><ul className="list-disc space-y-0.5 pl-5 text-[13px]">{r.highlights.map((h) => <li key={h}>{h}</li>)}</ul></>) : null}

        {r.recordCount === 0 ? (
          <div className="my-10 rounded-md border border-dashed border-[#d6d3cf] py-12 text-center italic text-[#6b6763]">No records match the selected filters. Adjust the filters and generate again.</div>
        ) : (
          <>
            {charts.length > 0 && (
              <>
                <h3 className="mt-6 mb-2 text-[14px] font-bold text-[#c52038]">Charts</h3>
                <div className="grid gap-4 md:grid-cols-2">{charts.map((c) => <PreviewChart key={c.title} c={c} />)}</div>
              </>
            )}
            {r.tables.map((t, ti) => (
              <div key={ti}>
                <h3 className="mt-7 mb-2 text-[14px] font-bold text-[#c52038]">{t.title ?? `Detailed records (${t.rows.length})`}</h3>
                <div className="overflow-x-auto rounded-md border border-[#e2e0dc]">
                  <table className="w-full border-collapse text-[12px]">
                    <thead><tr className="bg-[#0b0b0d] text-[#f2efec]"><th className="px-2.5 py-2 text-right font-semibold">Nº</th>{t.columns.map((c) => <th key={c.key} className="px-2.5 py-2 font-semibold" style={{ textAlign: c.align ?? 'left' }}>{c.label}</th>)}</tr></thead>
                    <tbody>
                      {t.rows.map((row, i) => (
                        <tr key={i} className={i % 2 ? 'bg-[#f5f4f2]' : ''}>
                          <td className="px-2.5 py-1.5 text-right text-[#8a8580]">{i + 1}</td>
                          {t.columns.map((c) => <td key={c.key} className={cx('px-2.5 py-1.5', c.format && 'tabular-nums')} style={{ textAlign: c.align ?? 'left' }}>{formatCell(row[c.key], c)}</td>)}
                        </tr>
                      ))}
                      {t.totals && (
                        <tr className="border-t-2 border-[#c52038] bg-[#ecebe8] font-bold">
                          <td />{t.columns.map((c, i) => <td key={c.key} className="px-2.5 py-2 tabular-nums" style={{ textAlign: c.align ?? 'left' }}>{t.totals![c.key] !== undefined ? formatCell(t.totals![c.key], c) : i === 0 ? 'TOTAL' : ''}</td>)}
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <footer className="flex justify-between border-t border-[#e2e0dc] px-10 py-3 text-[10.5px] text-[#6b6763]">
        <span>{name} — Internal document. Confidential.</span><span>Generated {generated}</span><span>Preview · page numbers appear in PDF/print</span>
      </footer>
    </div>
  );
}

function PreviewChart({ c }: { c: ReportChart }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, { ...chartConfig(c, { animate: true }), options: { ...chartConfig(c).options, responsive: true, maintainAspectRatio: false } });
    return () => chart.destroy();
  }, [c]);
  return (
    <figure className="rounded-md border border-[#e2e0dc] p-3">
      <figcaption className="mb-2 text-[12.5px] font-semibold">{c.title}</figcaption>
      <div className="relative h-[240px]"><canvas ref={ref} /></div>
    </figure>
  );
}
