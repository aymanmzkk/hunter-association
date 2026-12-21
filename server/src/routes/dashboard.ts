import { Router } from 'express';
import { prisma, syncExpiredLicenses } from '../db.js';
import { requireAdmin } from '../auth.js';
import { ah } from '../lib/http.js';
import { hunterInclude, hunterSummary, missionSummary } from '../lib/serialize.js';
import { lastMonths, monthKey } from '../lib/time.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', requireAdmin, ah(async (_req, res) => {
  await syncExpiredLicenses();
  const now = new Date();
  const [totalHunters, activeHunters, totalMissions, completed, inProgress, activeLic, suspendedLic, expiredLic] = await Promise.all([
    prisma.hunter.count(),
    prisma.hunter.count({ where: { status: 'ACTIVE' } }),
    prisma.mission.count(),
    prisma.mission.count({ where: { status: 'COMPLETED' } }),
    prisma.mission.count({ where: { status: 'IN_PROGRESS' } }),
    prisma.hunterLicense.count({ where: { status: 'ACTIVE' } }),
    prisma.hunterLicense.count({ where: { status: 'SUSPENDED' } }),
    prisma.hunterLicense.count({ where: { status: 'EXPIRED' } }),
  ]);

  const missionInclude = { assignments: { include: { hunter: true } } };
  const [recentHunters, recentMissions, upcoming, top, activity, byStatus] = await Promise.all([
    prisma.hunter.findMany({ orderBy: { registeredAt: 'desc' }, take: 5, include: hunterInclude }),
    prisma.mission.findMany({ orderBy: { createdAt: 'desc' }, take: 5, include: missionInclude }),
    prisma.mission.findMany({ where: { status: { in: ['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS'] }, deadline: { gte: now } }, orderBy: { deadline: 'asc' }, take: 6, include: missionInclude }),
    prisma.hunter.findMany({ where: { status: 'ACTIVE' }, orderBy: { xp: 'desc' }, take: 5, include: hunterInclude }),
    prisma.activityRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 12 }),
    prisma.mission.groupBy({ by: ['status'], _count: true }),
  ]);

  // Monthly activity over the last 12 months, from real timestamps.
  const months = lastMonths(12, now);
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const [created, done, regs] = await Promise.all([
    prisma.mission.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.mission.findMany({ where: { completedAt: { gte: since } }, select: { completedAt: true } }),
    prisma.hunter.findMany({ where: { registeredAt: { gte: since } }, select: { registeredAt: true } }),
  ]);
  const monthly = months.map((m) => ({
    month: m.label,
    created: created.filter((x) => monthKey(x.createdAt) === m.key).length,
    completed: done.filter((x) => x.completedAt && monthKey(x.completedAt) === m.key).length,
    registrations: regs.filter((x) => monthKey(x.registeredAt) === m.key).length,
  }));

  res.json({
    stats: { totalHunters, activeHunters, totalMissions, completed, inProgress, activeLicenses: activeLic, suspendedLicenses: suspendedLic, expiredLicenses: expiredLic },
    recentHunters: recentHunters.map(hunterSummary),
    recentMissions: recentMissions.map(missionSummary),
    upcomingDeadlines: upcoming.map(missionSummary),
    topHunters: top.map(hunterSummary),
    activity,
    missionDistribution: byStatus.map((s) => ({ status: s.status, count: s._count })),
    monthly,
  });
}));
