import { Prisma } from '@prisma/client';
import { prisma, syncExpiredLicenses } from '../db.js';
import { DIFFICULTIES, LICENSE_STATUS, MISSION_CATEGORIES, MISSION_STATUS, RANKS, SPECIALTIES, rankFor, rankRange } from './constants.js';
import { dateRange, str } from './http.js';
import { lastMonths, monthKey, monthsBetween, ymd } from './time.js';

/**
 * Report contract shared with the client. One builder per report; each builder loads ONE
 * filtered dataset and derives the table, the summary figures and the charts from it,
 * so every part of the report reflects exactly the same filters.
 */
export interface ReportColumn { key: string; label: string; align?: 'left' | 'right' | 'center'; width?: number | '*' | 'auto'; format?: 'int' | 'jenny' | 'date' | 'percent' }
export interface ReportTable { title?: string; columns: ReportColumn[]; rows: Record<string, string | number | null>[]; totals?: Record<string, string | number | null> }
export interface ReportChart { title: string; type: 'bar' | 'doughnut' | 'line' | 'horizontalBar'; labels: string[]; datasets: { label: string; data: number[] }[] }
export interface ReportResult {
  id: string; title: string; subtitle: string; generatedAt: string;
  filters: { label: string; value: string }[];
  summary: { label: string; value: string | number; hint?: string }[];
  tables: ReportTable[]; charts: ReportChart[]; highlights?: string[];
  recordCount: number;
}

type Q = Record<string, unknown>;
const fmtInt = (n: number) => n.toLocaleString('en-US');
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '—');
const label = (s: string) => s.replace(/_/g, ' ').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

function filterList(q: Q, defs: [string, string, ((v: string) => string)?][]) {
  const out = defs.filter(([k]) => str(q[k])).map(([k, l, f]) => ({ label: l, value: f ? f(str(q[k])!) : str(q[k])! }));
  return out.length ? out : [{ label: 'Filters', value: 'None — all records' }];
}
function rangeText(from: unknown, to: unknown) {
  const f = str(from), t = str(to);
  return f || t ? `${f ?? 'start'} → ${t ?? 'today'}` : null;
}

// ─────────────────────────────── Report 1: Hunter Activity ───────────────────────────────
export async function hunterActivityReport(q: Q): Promise<ReportResult> {
  await syncExpiredLicenses();
  const range = dateRange(q.from, q.to);
  const where: Prisma.HunterWhereInput = {};
  if (str(q.specialty)) where.specialty = str(q.specialty);
  const rr = str(q.rank) ? rankRange(str(q.rank)!) : null;
  if (rr) where.xp = rr;
  if (str(q.license) === 'NONE') where.license = null;
  else if (str(q.license)) where.license = { status: str(q.license) };

  const hunters = await prisma.hunter.findMany({
    where, orderBy: { code: 'asc' },
    include: { license: true, assignments: { include: { mission: true } }, xpLog: range ? { where: { createdAt: range } } : true },
  });
  const inRange = (d: Date | null) => !range || (!!d && (!range.gte || d >= range.gte) && (!range.lte || d <= range.lte));

  const rows = hunters.map((h) => {
    const ms = h.assignments.map((a) => a.mission);
    return {
      code: h.code, name: h.fullName, specialty: h.specialty, rank: rankFor(h.xp).name,
      completed: ms.filter((m) => m.status === 'COMPLETED' && inRange(m.completedAt)).length,
      active: ms.filter((m) => (m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS')).length,
      xp: range ? h.xpLog.reduce((s, t) => s + t.amount, 0) : h.xp,
      license: h.license ? label(h.license.status) : 'No license',
      _status: h.status,
    };
  });
  const totalXp = rows.reduce((s, r) => s + r.xp, 0);
  const totalCompleted = rows.reduce((s, r) => s + r.completed, 0);
  const most = [...rows].sort((a, b) => b.completed - a.completed || b.xp - a.xp)[0];
  const xpLabel = range ? 'XP earned (period)' : 'XP points';

  const bySpec = SPECIALTIES.map((s) => rows.filter((r) => r.specialty === s).length);
  const top = [...rows].sort((a, b) => b.completed - a.completed).slice(0, 10);

  return {
    id: 'hunter-activity', title: 'Hunter Activity Report', subtitle: 'Registered Hunters and their mission activity',
    generatedAt: new Date().toISOString(),
    filters: [
      ...(rangeText(q.from, q.to) ? [{ label: 'Activity period', value: rangeText(q.from, q.to)! }] : []),
      ...filterList(q, [['specialty', 'Specialty'], ['rank', 'Rank', (v) => RANKS.find((r) => r.key === v)?.name ?? v], ['license', 'License status', (v) => (v === 'NONE' ? 'No license' : label(v))]]).filter((f) => f.label !== 'Filters' || !rangeText(q.from, q.to)),
    ],
    summary: [
      { label: 'Total Hunters', value: rows.length },
      { label: 'Active Hunters', value: rows.filter((r) => r._status === 'ACTIVE').length },
      { label: 'Avg. completed missions', value: rows.length ? (totalCompleted / rows.length).toFixed(2) : '0' },
      { label: range ? 'XP earned in period' : 'Total XP', value: fmtInt(totalXp) },
      { label: 'Most active Hunter', value: most && most.completed > 0 ? `${most.name} (${most.completed})` : '—' },
    ],
    tables: [{
      columns: [
        { key: 'code', label: 'Hunter ID', width: 'auto' }, { key: 'name', label: 'Hunter', width: '*' }, { key: 'specialty', label: 'Specialty', width: 'auto' },
        { key: 'rank', label: 'Rank', width: 'auto' }, { key: 'completed', label: 'Completed', align: 'right', width: 'auto', format: 'int' },
        { key: 'active', label: 'Active', align: 'right', width: 'auto', format: 'int' }, { key: 'xp', label: xpLabel, align: 'right', width: 'auto', format: 'int' },
        { key: 'license', label: 'License', width: 'auto' },
      ],
      rows: rows.map(({ _status, ...r }) => r),
      totals: { name: `${rows.length} hunters`, completed: totalCompleted, active: rows.reduce((s, r) => s + r.active, 0), xp: totalXp },
    }],
    charts: [
      { title: 'Completed missions by Hunter (top 10)', type: 'horizontalBar', labels: top.map((r) => r.name), datasets: [{ label: 'Completed', data: top.map((r) => r.completed) }] },
      { title: 'Hunters by specialty', type: 'doughnut', labels: [...SPECIALTIES], datasets: [{ label: 'Hunters', data: bySpec }] },
    ],
    recordCount: rows.length,
  };
}

// ─────────────────────────────── Report 2: Mission Performance ───────────────────────────────
export async function missionPerformanceReport(q: Q): Promise<ReportResult> {
  const where: Prisma.MissionWhereInput = {};
  const range = dateRange(q.from, q.to);
  if (range) where.createdAt = range;
  for (const k of ['difficulty', 'category', 'status'] as const) if (str(q[k])) where[k] = str(q[k]);
  let hunterName: string | null = null;
  if (str(q.hunterId)) {
    where.assignments = { some: { hunterId: str(q.hunterId) } };
    hunterName = (await prisma.hunter.findUnique({ where: { id: str(q.hunterId) } }))?.fullName ?? 'Unknown hunter';
  }
  const missions = await prisma.mission.findMany({ where, orderBy: { createdAt: 'asc' }, include: { assignments: { include: { hunter: { select: { fullName: true } } } } } });

  const by = (s: string) => missions.filter((m) => m.status === s).length;
  const completed = by('COMPLETED');
  const rewards = missions.filter((m) => m.status === 'COMPLETED').reduce((s, m) => s + m.reward, 0);
  const rows = missions.map((m) => ({
    code: m.code, title: m.title, category: m.category, difficulty: m.difficulty,
    hunters: m.assignments.map((a) => a.hunter.fullName).join(', ') || '—',
    created: ymd(m.createdAt), completed: ymd(m.completedAt), reward: m.reward, status: label(m.status),
  }));

  return {
    id: 'mission-performance', title: 'Mission Performance Report', subtitle: 'Missions posted by the Association and their outcome',
    generatedAt: new Date().toISOString(),
    filters: [
      ...(rangeText(q.from, q.to) ? [{ label: 'Created', value: rangeText(q.from, q.to)! }] : []),
      ...(hunterName ? [{ label: 'Assigned Hunter', value: hunterName }] : []),
      ...filterList(q, [['difficulty', 'Difficulty'], ['category', 'Category'], ['status', 'Status', label]]),
    ].filter((f, _i, all) => f.label !== 'Filters' || all.length === 1),
    summary: [
      { label: 'Total missions', value: missions.length },
      { label: 'Completed', value: completed },
      { label: 'Pending', value: by('AVAILABLE') + by('ASSIGNED'), hint: 'Available + Assigned' },
      { label: 'In progress', value: by('IN_PROGRESS') },
      { label: 'Cancelled', value: by('CANCELLED') },
      { label: 'Completion', value: pct(completed, missions.length), hint: 'Completed ÷ total' },
      { label: 'Rewards distributed', value: `${fmtInt(rewards)} J`, hint: 'Sum of completed missions' },
    ],
    tables: [{
      columns: [
        { key: 'code', label: 'ID', width: 'auto' }, { key: 'title', label: 'Mission', width: '*' }, { key: 'category', label: 'Category', width: 'auto' },
        { key: 'difficulty', label: 'Diff.', align: 'center', width: 'auto' }, { key: 'hunters', label: 'Assigned Hunters', width: 90 },
        { key: 'created', label: 'Created', width: 'auto' }, { key: 'completed', label: 'Completed', width: 'auto' },
        { key: 'reward', label: 'Reward (J)', align: 'right', width: 'auto', format: 'jenny' }, { key: 'status', label: 'Status', width: 'auto' },
      ],
      rows,
      totals: { title: `${rows.length} missions`, reward: missions.reduce((s, m) => s + m.reward, 0) },
    }],
    charts: [
      { title: 'Missions by status', type: 'doughnut', labels: MISSION_STATUS.map(label), datasets: [{ label: 'Missions', data: MISSION_STATUS.map(by) }] },
      { title: 'Missions by difficulty', type: 'bar', labels: [...DIFFICULTIES], datasets: [
        { label: 'Completed', data: DIFFICULTIES.map((d) => missions.filter((m) => m.difficulty === d && m.status === 'COMPLETED').length) },
        { label: 'Not completed', data: DIFFICULTIES.map((d) => missions.filter((m) => m.difficulty === d && m.status !== 'COMPLETED').length) },
      ] },
    ],
    recordCount: rows.length,
  };
}

// ─────────────────────────────── Report 3: Hunter Licenses ───────────────────────────────
export async function licenseReport(q: Q): Promise<ReportResult> {
  await syncExpiredLicenses();
  const where: Prisma.HunterLicenseWhereInput = {};
  if (str(q.status)) where.status = str(q.status);
  if (str(q.specialty)) where.hunter = { specialty: str(q.specialty) };
  const issued = dateRange(q.issuedFrom, q.issuedTo);
  if (issued) where.issuedAt = issued;
  const expires = dateRange(q.expiresFrom, q.expiresTo);
  if (expires) where.expiresAt = expires;
  const licenses = await prisma.hunterLicense.findMany({ where, orderBy: { number: 'asc' }, include: { hunter: { select: { fullName: true, specialty: true } } } });

  const by = (s: string) => licenses.filter((l) => l.status === s).length;
  const years = [...new Set(licenses.map((l) => l.issuedAt.getUTCFullYear()))].sort();
  return {
    id: 'licenses', title: 'Hunter License Report', subtitle: 'Licenses issued by the Association and their standing',
    generatedAt: new Date().toISOString(),
    filters: [
      ...(rangeText(q.issuedFrom, q.issuedTo) ? [{ label: 'Issued', value: rangeText(q.issuedFrom, q.issuedTo)! }] : []),
      ...(rangeText(q.expiresFrom, q.expiresTo) ? [{ label: 'Expires', value: rangeText(q.expiresFrom, q.expiresTo)! }] : []),
      ...filterList(q, [['status', 'License status', label], ['specialty', 'Specialty']]),
    ].filter((f, _i, all) => f.label !== 'Filters' || all.length === 1),
    summary: [
      { label: 'Total licenses', value: licenses.length },
      { label: 'Active', value: by('ACTIVE') },
      { label: 'Suspended', value: by('SUSPENDED') },
      { label: 'Expired', value: by('EXPIRED') },
      { label: 'Active share', value: pct(by('ACTIVE'), licenses.length) },
    ],
    tables: [{
      columns: [
        { key: 'number', label: 'License No.', width: 'auto' }, { key: 'name', label: 'Hunter', width: '*' }, { key: 'specialty', label: 'Specialty', width: 'auto' },
        { key: 'issued', label: 'Issued', width: 'auto' }, { key: 'expires', label: 'Expires', width: 'auto' }, { key: 'status', label: 'Status', width: 'auto' },
      ],
      rows: licenses.map((l) => ({ number: l.number, name: l.hunter.fullName, specialty: l.hunter.specialty, issued: ymd(l.issuedAt), expires: ymd(l.expiresAt), status: label(l.status) })),
    }],
    charts: [
      { title: 'License status distribution', type: 'doughnut', labels: LICENSE_STATUS.map(label), datasets: [{ label: 'Licenses', data: LICENSE_STATUS.map(by) }] },
      { title: 'Licenses issued per year', type: 'bar', labels: years.map(String), datasets: [{ label: 'Issued', data: years.map((y) => licenses.filter((l) => l.issuedAt.getUTCFullYear() === y).length) }] },
    ],
    recordCount: licenses.length,
  };
}

// ─────────────────────────────── Report 4: Association Overview ───────────────────────────────
export async function overviewReport(q: Q): Promise<ReportResult> {
  await syncExpiredLicenses();
  const range = dateRange(q.from, q.to);
  const [hunters, missions, licenses, xp] = await Promise.all([
    prisma.hunter.findMany({ include: { assignments: { include: { mission: true } } } }),
    prisma.mission.findMany({ where: range ? { createdAt: range } : {} }),
    prisma.hunterLicense.findMany(),
    prisma.xPTransaction.findMany({ where: range ? { createdAt: range } : {} }),
  ]);
  const completed = missions.filter((m) => m.status === 'COMPLETED');
  const rewards = completed.reduce((s, m) => s + m.reward, 0);
  const xpTotal = xp.reduce((s, t) => s + t.amount, 0);
  const end = range?.lte ?? new Date();
  const months = range?.gte ? monthsBetween(range.gte, end) : lastMonths(12, end);
  const regs = hunters.filter((h) => !range || ((!range.gte || h.registeredAt >= range.gte) && (!range.lte || h.registeredAt <= range.lte)));

  const specRows = SPECIALTIES.map((s) => {
    const hs = hunters.filter((h) => h.specialty === s);
    return { specialty: s, hunters: hs.length, share: pct(hs.length, hunters.length), xp: hs.reduce((a, h) => a + h.xp, 0) };
  });
  const rankRows = RANKS.map((r) => ({ rank: r.name, minXp: r.minXp, hunters: hunters.filter((h) => rankFor(h.xp).key === r.key).length, share: pct(hunters.filter((h) => rankFor(h.xp).key === r.key).length, hunters.length) }));
  const diffRows = DIFFICULTIES.map((d) => {
    const ms = missions.filter((m) => m.difficulty === d);
    const done = ms.filter((m) => m.status === 'COMPLETED');
    return { difficulty: d, total: ms.length, completed: done.length, rate: pct(done.length, ms.length), rewards: done.reduce((s, m) => s + m.reward, 0) };
  });
  const monthRows = months.map((m) => ({
    month: m.label,
    registrations: regs.filter((h) => monthKey(h.registeredAt) === m.key).length,
    created: missions.filter((x) => monthKey(x.createdAt) === m.key).length,
    completed: completed.filter((x) => x.completedAt && monthKey(x.completedAt) === m.key).length,
    xp: xp.filter((t) => monthKey(t.createdAt) === m.key).reduce((s, t) => s + t.amount, 0),
  }));

  const topHunter = [...hunters].sort((a, b) => b.xp - a.xp)[0];
  const catCounts = MISSION_CATEGORIES.map((c) => ({ c, n: completed.filter((m) => m.category === c).length })).sort((a, b) => b.n - a.n)[0];
  const richest = [...completed].sort((a, b) => b.reward - a.reward)[0];
  const busiest = [...monthRows].sort((a, b) => b.completed - a.completed)[0];
  const highlights = [
    topHunter ? `Highest-ranked Hunter: ${topHunter.fullName} — ${rankFor(topHunter.xp).name}, ${fmtInt(topHunter.xp)} XP.` : null,
    catCounts && catCounts.n ? `Most completed category: ${catCounts.c} (${catCounts.n} missions).` : null,
    richest ? `Largest reward paid: ${richest.code} “${richest.title}” — ${fmtInt(richest.reward)} J.` : null,
    busiest && busiest.completed ? `Busiest month for completions: ${busiest.month} (${busiest.completed}).` : null,
    `License health: ${pct(licenses.filter((l) => l.status === 'ACTIVE').length, licenses.length)} of licenses active.`,
  ].filter(Boolean) as string[];

  return {
    id: 'overview', title: 'Association Overview Report', subtitle: 'State of the Hunter Association',
    generatedAt: new Date().toISOString(),
    filters: rangeText(q.from, q.to) ? [{ label: 'Activity period (missions, XP, registrations)', value: rangeText(q.from, q.to)! }] : [{ label: 'Period', value: 'All time (monthly view: last 12 months)' }],
    summary: [
      { label: 'Total Hunters', value: hunters.length },
      { label: 'Active Hunters', value: hunters.filter((h) => h.status === 'ACTIVE').length },
      { label: 'Missions', value: missions.length },
      { label: 'Completed', value: completed.length },
      { label: 'Completion', value: pct(completed.length, missions.length) },
      { label: 'Rewards distributed', value: `${fmtInt(rewards)} J` },
      { label: 'XP earned', value: fmtInt(xpTotal) },
      { label: 'Active licenses', value: `${licenses.filter((l) => l.status === 'ACTIVE').length} / ${licenses.length}` },
    ],
    highlights,
    tables: [
      { title: 'Hunters by specialty', columns: [{ key: 'specialty', label: 'Specialty', width: '*' }, { key: 'hunters', label: 'Hunters', align: 'right', format: 'int' }, { key: 'share', label: 'Share', align: 'right' }, { key: 'xp', label: 'Total XP', align: 'right', format: 'int' }], rows: specRows, totals: { specialty: 'Total', hunters: hunters.length, xp: hunters.reduce((s, h) => s + h.xp, 0) } },
      { title: 'Hunters by rank', columns: [{ key: 'rank', label: 'Rank', width: '*' }, { key: 'minXp', label: 'From XP', align: 'right', format: 'int' }, { key: 'hunters', label: 'Hunters', align: 'right', format: 'int' }, { key: 'share', label: 'Share', align: 'right' }], rows: rankRows },
      { title: 'Mission performance by difficulty', columns: [{ key: 'difficulty', label: 'Difficulty', width: '*' }, { key: 'total', label: 'Missions', align: 'right', format: 'int' }, { key: 'completed', label: 'Completed', align: 'right', format: 'int' }, { key: 'rate', label: 'Completion', align: 'right' }, { key: 'rewards', label: 'Rewards (J)', align: 'right', format: 'jenny' }], rows: diffRows, totals: { difficulty: 'Total', total: missions.length, completed: completed.length, rate: pct(completed.length, missions.length), rewards } },
      { title: 'License distribution', columns: [{ key: 'status', label: 'Status', width: '*' }, { key: 'count', label: 'Licenses', align: 'right', format: 'int' }, { key: 'share', label: 'Share', align: 'right' }], rows: LICENSE_STATUS.map((s) => ({ status: label(s), count: licenses.filter((l) => l.status === s).length, share: pct(licenses.filter((l) => l.status === s).length, licenses.length) })) },
      { title: 'Monthly activity', columns: [{ key: 'month', label: 'Month', width: '*' }, { key: 'registrations', label: 'Registrations', align: 'right', format: 'int' }, { key: 'created', label: 'Missions posted', align: 'right', format: 'int' }, { key: 'completed', label: 'Completed', align: 'right', format: 'int' }, { key: 'xp', label: 'XP earned', align: 'right', format: 'int' }], rows: monthRows },
    ],
    charts: [
      { title: 'Monthly activity', type: 'line', labels: monthRows.map((m) => m.month), datasets: [{ label: 'Missions posted', data: monthRows.map((m) => m.created) }, { label: 'Completed', data: monthRows.map((m) => m.completed) }] },
      { title: 'Hunters by specialty', type: 'doughnut', labels: [...SPECIALTIES], datasets: [{ label: 'Hunters', data: specRows.map((r) => r.hunters) }] },
      { title: 'Missions by difficulty', type: 'bar', labels: [...DIFFICULTIES], datasets: [{ label: 'Total', data: diffRows.map((r) => r.total) }, { label: 'Completed', data: diffRows.map((r) => r.completed) }] },
    ],
    recordCount: hunters.length + missions.length + licenses.length,
  };
}

export const REPORTS = {
  'hunter-activity': hunterActivityReport,
  'mission-performance': missionPerformanceReport,
  licenses: licenseReport,
  overview: overviewReport,
} as const;
