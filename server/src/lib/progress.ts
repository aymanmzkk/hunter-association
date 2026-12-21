import { Prisma } from '@prisma/client';
import { prisma, logActivity } from '../db.js';
import { ACHIEVEMENTS, REPUTATION_BY_DIFFICULTY, XP_BY_DIFFICULTY, rankFor, type Difficulty } from './constants.js';

type Tx = Prisma.TransactionClient;

/**
 * Pays XP + reputation to every hunter assigned to a mission, exactly once.
 * The unique (hunterId, missionId) key on XPTransaction is the guard: a second
 * call for the same mission finds the existing row and pays nothing.
 */
export async function awardMissionCompletion(missionId: string, actorId: string | null, db: Tx | typeof prisma = prisma) {
  const mission = await db.mission.findUniqueOrThrow({ where: { id: missionId }, include: { assignments: true } });
  const diff = mission.difficulty as Difficulty;
  const xp = XP_BY_DIFFICULTY[diff];
  const rep = REPUTATION_BY_DIFFICULTY[diff];
  const paid: string[] = [];

  for (const a of mission.assignments) {
    const existing = await db.xPTransaction.findUnique({ where: { hunterId_missionId: { hunterId: a.hunterId, missionId } } });
    if (existing) continue;
    await db.xPTransaction.create({
      data: { hunterId: a.hunterId, missionId, amount: xp, reason: `Mission ${mission.code} completed (${diff})`, createdAt: mission.completedAt ?? new Date() },
    });
    const h = await db.hunter.findUniqueOrThrow({ where: { id: a.hunterId } });
    await db.hunter.update({ where: { id: a.hunterId }, data: { xp: { increment: xp }, reputation: Math.min(100, h.reputation + rep) } });
    paid.push(a.hunterId);
  }
  for (const hunterId of paid) await evaluateAchievements(hunterId, db, mission.completedAt ?? new Date());
  if (paid.length) {
    await db.activityRecord.create({
      data: { type: 'XP_AWARDED', message: `${xp} XP awarded to ${paid.length} hunter(s) for ${mission.code}`, missionId, actorId, createdAt: mission.completedAt ?? new Date() },
    });
  }
  return { xpEach: xp, hunters: paid.length };
}

/** Checks every achievement rule against real data; awards missing ones (never twice). */
export async function evaluateAchievements(hunterId: string, db: Tx | typeof prisma = prisma, at = new Date()) {
  const hunter = await db.hunter.findUniqueOrThrow({
    where: { id: hunterId },
    include: { assignments: { include: { mission: true } }, achievements: { include: { achievement: true } } },
  });
  const done = hunter.assignments.map((a) => a.mission).filter((m) => m.status === 'COMPLETED');
  const byCat = new Map<string, number>();
  done.forEach((m) => byCat.set(m.category, (byCat.get(m.category) ?? 0) + 1));
  const rank = rankFor(hunter.xp);

  const rules: Record<(typeof ACHIEVEMENTS)[number]['key'], boolean> = {
    FIRST_MISSION: done.length >= 1,
    MISSION_SPECIALIST: [...byCat.values()].some((n) => n >= 5),
    VETERAN_HUNTER: done.length >= 10,
    ELITE_HUNTER: hunter.xp >= 20_000,
    MASTER_EXPLORATION: (byCat.get('Exploration') ?? 0) >= 3,
    HIGH_REPUTATION: hunter.reputation >= 85,
    S_RANK_SURVIVOR: done.some((m) => m.difficulty === 'S'),
    STAR_HUNTER: rank.stars >= 1,
  };
  const owned = new Set(hunter.achievements.map((ha) => ha.achievement.key));
  const earned: string[] = [];
  for (const [key, ok] of Object.entries(rules)) {
    if (!ok || owned.has(key)) continue;
    const ach = await db.achievement.findUnique({ where: { key } });
    if (!ach) continue;
    await db.hunterAchievement.create({ data: { hunterId, achievementId: ach.id, awardedAt: at } });
    await db.activityRecord.create({ data: { type: 'ACHIEVEMENT_EARNED', message: `${hunter.fullName} earned “${ach.name}”`, hunterId, createdAt: at } });
    earned.push(ach.name);
  }
  return earned;
}

/** Grants XP outside of missions (e.g. prior service record). */
export async function grantXp(hunterId: string, amount: number, reason: string, at = new Date()) {
  await prisma.xPTransaction.create({ data: { hunterId, amount, reason, createdAt: at } });
  await prisma.hunter.update({ where: { id: hunterId }, data: { xp: { increment: amount } } });
  await evaluateAchievements(hunterId, prisma, at);
}

export { logActivity };
