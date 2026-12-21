import { Router } from 'express';
import { prisma, syncExpiredLicenses } from '../db.js';
import { requireAdmin } from '../auth.js';
import { ah, dateRange } from '../lib/http.js';
import { DIFFICULTIES, LICENSE_STATUS, MISSION_CATEGORIES, MISSION_STATUS, RANKS, SPECIALTIES, rankFor } from '../lib/constants.js';
import { lastMonths, monthKey, monthsBetween } from '../lib/time.js';

export const statsRouter = Router();
statsRouter.use(requireAdmin);

const count = <T>(items: T[], keys: readonly string[], pick: (t: T) => string) =>
  keys.map((k) => ({ name: k, value: items.filter((i) => pick(i) === k).length }));

/**
 * Every figure here is computed from the database.
 * The optional ?from&to window applies to time-based data: mission creation, completions,
 * registrations and XP/reward flow. Hunter and license composition are current snapshots.
 */
statsRouter.get('/', ah(async (req, res) => {
  await syncExpiredLicenses();
  const range = dateRange(req.query.from, req.query.to);
  const [hunters, missions, licenses, xpTx] = await Promise.all([
    prisma.hunter.findMany({ include: { assignments: { include: { mission: true } } } }),
    prisma.mission.findMany({ where: range ? { createdAt: range } : {}, include: { _count: { select: { assignments: true } } } }),
    prisma.hunterLicense.findMany({ include: { hunter: { select: { specialty: true } } } }),
    prisma.xPTransaction.findMany({ where: range ? { createdAt: range } : {} }),
  ]);

  const inRange = (d: Date | null) => !!d && (!range?.gte || d >= range.gte) && (!range?.lte || d <= range.lte);
  const completed = missions.filter((m) => m.status === 'COMPLETED' && m.completedAt);
  const avgDays = completed.length ? completed.reduce((s, m) => s + (+m.completedAt! - +m.createdAt) / 864e5, 0) / completed.length : null;
  const closed = missions.filter((m) => m.status === 'COMPLETED' || m.status === 'CANCELLED').length;

  const perf = hunters.map((h) => {
    const ms = h.assignments.map((a) => a.mission);
    const done = ms.filter((m) => m.status === 'COMPLETED' && (!range || inRange(m.completedAt)));
    return { id: h.id, name: h.fullName, completed: done.length, active: ms.filter((m) => m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS').length, cancelled: ms.filter((m) => m.status === 'CANCELLED').length, xp: h.xp };
  }).sort((a, b) => b.completed - a.completed || b.xp - a.xp);

  const end = range?.lte ?? new Date();
  const months = range?.gte ? monthsBetween(range.gte, end) : lastMonths(12, end);
  const allCompletions = await prisma.mission.findMany({ where: { completedAt: range ?? { not: null } }, select: { completedAt: true, reward: true } });
  const regs = await prisma.hunter.findMany({ where: range ? { registeredAt: range } : {}, select: { registeredAt: true } });
  const monthly = months.map((m) => ({
    month: m.label,
    registrations: regs.filter((r) => monthKey(r.registeredAt) === m.key).length,
    completions: allCompletions.filter((c) => c.completedAt && monthKey(c.completedAt) === m.key).length,
    missionsCreated: missions.filter((x) => monthKey(x.createdAt) === m.key).length,
    xp: xpTx.filter((t) => monthKey(t.createdAt) === m.key).reduce((s, t) => s + t.amount, 0),
    rewards: allCompletions.filter((c) => c.completedAt && monthKey(c.completedAt) === m.key).reduce((s, c) => s + c.reward, 0),
  }));

  res.json({
    range: { from: range?.gte ?? null, to: range?.lte ?? null },
    hunters: {
      total: hunters.length,
      active: hunters.filter((h) => h.status === 'ACTIVE').length,
      bySpecialty: count(hunters, SPECIALTIES, (h) => h.specialty),
      byRank: RANKS.map((r) => ({ name: r.name, value: hunters.filter((h) => rankFor(h.xp).key === r.key).length })),
      byStatus: count(hunters, ['ACTIVE', 'INACTIVE', 'RETIRED'], (h) => h.status),
      mostActive: perf.slice(0, 8),
    },
    missions: {
      total: missions.length,
      byDifficulty: count(missions, DIFFICULTIES, (m) => m.difficulty),
      byCategory: count(missions, MISSION_CATEGORIES, (m) => m.category),
      byStatus: count(missions, MISSION_STATUS, (m) => m.status),
      completionRate: closed ? completed.length / closed : null,
      completionShare: missions.length ? completed.length / missions.length : null,
      avgCompletionDays: avgDays,
    },
    licenses: {
      total: licenses.length,
      byStatus: count(licenses, LICENSE_STATUS, (l) => l.status),
      bySpecialty: count(licenses, SPECIALTIES, (l) => l.hunter.specialty),
    },
    general: {
      rewardsDistributed: allCompletions.reduce((s, c) => s + c.reward, 0),
      xpEarned: xpTx.reduce((s, t) => s + t.amount, 0),
      missionXpEarned: xpTx.filter((t) => t.missionId).reduce((s, t) => s + t.amount, 0),
      monthly,
    },
  });
}));
