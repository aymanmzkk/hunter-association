import { Router } from 'express';
import { prisma } from '../db.js';
import { ah, str } from '../lib/http.js';
import { ACHIEVEMENTS, RANKS, rankFor } from '../lib/constants.js';

export const rankingsRouter = Router();

/** Leaderboard computed from live data. Visible to every signed-in user. */
rankingsRouter.get('/', ah(async (req, res) => {
  const specialty = str(req.query.specialty);
  const includeInactive = req.query.includeInactive === 'true';
  const hunters = await prisma.hunter.findMany({
    where: { ...(specialty ? { specialty } : {}), ...(includeInactive ? {} : { status: 'ACTIVE' }) },
    include: { assignments: { include: { mission: { select: { status: true } } } }, achievements: { include: { achievement: true } } },
  });
  const rows = hunters.map((h) => {
    const rank = rankFor(h.xp);
    return {
      id: h.id, code: h.code, fullName: h.fullName, portraitUrl: h.portraitUrl, emblemColor: h.emblemColor, specialty: h.specialty, nenType: h.nenType,
      xp: h.xp, reputation: h.reputation, rank: { key: rank.key, name: rank.name, stars: rank.stars, progress: rank.progress, nextName: rank.next?.name ?? null, nextMinXp: rank.next?.minXp ?? null },
      completed: h.assignments.filter((a) => a.mission.status === 'COMPLETED').length,
      achievements: h.achievements.map((a) => ({ key: a.achievement.key, name: a.achievement.name, icon: a.achievement.icon, tier: a.achievement.tier })),
    };
  });
  const sort = str(req.query.sort) ?? 'xp';
  const key = (r: (typeof rows)[number]) => (sort === 'completed' ? r.completed : sort === 'achievements' ? r.achievements.length : sort === 'reputation' ? r.reputation : r.xp);
  rows.sort((a, b) => key(b) - key(a) || b.xp - a.xp || a.fullName.localeCompare(b.fullName));
  res.json({ rows: rows.map((r, i) => ({ position: i + 1, ...r })), ranks: RANKS });
}));

rankingsRouter.get('/achievements', ah(async (_req, res) => {
  const list = await prisma.achievement.findMany({ include: { holders: { include: { hunter: { select: { id: true, fullName: true, portraitUrl: true, emblemColor: true } } }, orderBy: { awardedAt: 'asc' } } } });
  const order = ACHIEVEMENTS.map((a) => a.key as string);
  list.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  res.json(list.map((a) => ({ ...a, holders: a.holders.map((h) => ({ ...h.hunter, awardedAt: h.awardedAt })) })));
}));
