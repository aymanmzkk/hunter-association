import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma, logActivity, syncExpiredLicenses } from '../db.js';
import { requireAdmin } from '../auth.js';
import { ah, dateRange, HttpError, parse, str } from '../lib/http.js';
import { DIFFICULTIES, MISSION_CATEGORIES, MISSION_STATUS } from '../lib/constants.js';
import { missionSummary } from '../lib/serialize.js';
import { awardMissionCompletion } from '../lib/progress.js';

export const missionsRouter = Router();
const include = { assignments: { include: { hunter: true }, orderBy: { assignedAt: 'asc' as const } } };

async function nextMissionCode() {
  const all = await prisma.mission.findMany({ select: { code: true } });
  const max = all.reduce((m, x) => Math.max(m, Number(x.code.replace(/\D/g, '')) || 0), 0);
  return `M-${String(max + 1).padStart(4, '0')}`;
}

/** Hunters see only missions they are assigned to; admins see all. */
missionsRouter.get('/', ah(async (req, res) => {
  const where: Prisma.MissionWhereInput = {};
  const q = str(req.query.q);
  if (q) where.OR = [{ title: { contains: q } }, { code: { contains: q } }, { description: { contains: q } }];
  for (const k of ['status', 'difficulty', 'category'] as const) if (str(req.query[k])) where[k] = str(req.query[k]);
  const created = dateRange(req.query.from, req.query.to);
  if (created) where.createdAt = created;
  if (str(req.query.hunterId)) where.assignments = { some: { hunterId: str(req.query.hunterId) } };
  if (req.user!.role !== 'ADMIN') where.assignments = { some: { hunterId: req.user!.hunterId ?? '__none__' } };

  const sort = str(req.query.sort) ?? 'newest';
  const orderBy: Prisma.MissionOrderByWithRelationInput =
    sort === 'deadline' ? { deadline: 'asc' } : sort === 'reward' ? { reward: 'desc' } : sort === 'oldest' ? { createdAt: 'asc' } : { createdAt: 'desc' };
  const missions = await prisma.mission.findMany({ where, orderBy, include });
  res.json(missions.map(missionSummary));
}));

missionsRouter.get('/:id', ah(async (req, res) => {
  const m = await prisma.mission.findUnique({ where: { id: String(req.params.id) }, include: { ...include, activities: { orderBy: { createdAt: 'desc' }, take: 20 } } });
  if (!m) throw new HttpError(404, 'Mission not found');
  if (req.user!.role !== 'ADMIN' && !m.assignments.some((a) => a.hunterId === req.user!.hunterId)) throw new HttpError(403, 'This mission is not assigned to you');
  res.json({ ...missionSummary(m), activities: m.activities });
}));

const missionBody = z.object({
  title: z.string().trim().min(3, 'Title is too short').max(120),
  description: z.string().max(2000).default(''),
  category: z.enum(MISSION_CATEGORIES),
  difficulty: z.enum(DIFFICULTIES),
  reward: z.coerce.number().int().min(0).max(10_000_000_000),
  deadline: z.union([z.string().date(), z.literal(''), z.null()]).optional().transform((v) => (v ? new Date(`${v}T23:59:59.000Z`) : null)),
});

missionsRouter.post('/', requireAdmin, ah(async (req, res) => {
  const data = parse(missionBody, req.body);
  const m = await prisma.mission.create({ data: { ...data, code: await nextMissionCode() }, include });
  await logActivity({ type: 'MISSION_CREATED', message: `Mission ${m.code} “${m.title}” posted (${m.difficulty})`, missionId: m.id, actorId: req.user!.id });
  res.status(201).json(missionSummary(m));
}));

missionsRouter.put('/:id', requireAdmin, ah(async (req, res) => {
  const data = parse(missionBody, req.body);
  const current = await prisma.mission.findUniqueOrThrow({ where: { id: String(req.params.id) } });
  // XP for a completed mission was already paid at its original difficulty; changing it would make the record lie.
  if (current.status === 'COMPLETED' && data.difficulty !== current.difficulty) throw new HttpError(409, 'Difficulty of a completed mission cannot change (XP was already paid)');
  const m = await prisma.mission.update({ where: { id: String(req.params.id) }, data, include });
  await logActivity({ type: 'MISSION_UPDATED', message: `Mission ${m.code} was edited`, missionId: m.id, actorId: req.user!.id });
  res.json(missionSummary(m));
}));

missionsRouter.delete('/:id', requireAdmin, ah(async (req, res) => {
  const m = await prisma.mission.delete({ where: { id: String(req.params.id) } });
  await logActivity({ type: 'MISSION_DELETED', message: `Mission ${m.code} “${m.title}” deleted`, actorId: req.user!.id });
  res.json({ ok: true });
}));

/** Replaces the assigned hunters. Only active hunters with an active license can take missions. */
missionsRouter.put('/:id/assignments', requireAdmin, ah(async (req, res) => {
  const { hunterIds } = parse(z.object({ hunterIds: z.array(z.string()).max(12) }), req.body);
  await syncExpiredLicenses();
  const mission = await prisma.mission.findUniqueOrThrow({ where: { id: String(req.params.id) }, include: { assignments: true } });
  if (mission.status === 'COMPLETED' || mission.status === 'CANCELLED') throw new HttpError(409, `Assignments are locked on a ${mission.status.toLowerCase()} mission`);

  const unique = [...new Set(hunterIds)];
  const hunters = await prisma.hunter.findMany({ where: { id: { in: unique } }, include: { license: true } });
  if (hunters.length !== unique.length) throw new HttpError(400, 'One or more hunters do not exist');
  const blocked = hunters.filter((h) => h.status !== 'ACTIVE' || h.license?.status !== 'ACTIVE');
  const existing = new Set(mission.assignments.map((a) => a.hunterId));
  const newlyBlocked = blocked.filter((h) => !existing.has(h.id));
  if (newlyBlocked.length) throw new HttpError(409, `Cannot assign ${newlyBlocked.map((h) => h.fullName).join(', ')}: an active status and an active license are required`);

  await prisma.$transaction(async (tx) => {
    await tx.missionAssignment.deleteMany({ where: { missionId: mission.id, hunterId: { notIn: unique } } });
    for (const hid of unique) if (!existing.has(hid)) await tx.missionAssignment.create({ data: { missionId: mission.id, hunterId: hid } });
    let status = mission.status;
    if (unique.length && status === 'AVAILABLE') status = 'ASSIGNED';
    if (!unique.length && (status === 'ASSIGNED' || status === 'IN_PROGRESS')) status = 'AVAILABLE';
    await tx.mission.update({ where: { id: mission.id }, data: { status } });
  });
  const names = hunters.map((h) => h.fullName).join(', ') || 'nobody';
  await logActivity({ type: 'MISSION_ASSIGNED', message: `Mission ${mission.code} assigned to ${names}`, missionId: mission.id, actorId: req.user!.id });
  const m = await prisma.mission.findUniqueOrThrow({ where: { id: mission.id }, include });
  res.json(missionSummary(m));
}));

/**
 * Status changes. COMPLETED is terminal: it stamps completedAt and pays XP once.
 * Allowed: AVAILABLE→ASSIGNED/CANCELLED, ASSIGNED→IN_PROGRESS/AVAILABLE/CANCELLED,
 * IN_PROGRESS→COMPLETED/ASSIGNED/CANCELLED, CANCELLED→AVAILABLE.
 */
const TRANSITIONS: Record<string, string[]> = {
  AVAILABLE: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'AVAILABLE', 'CANCELLED', 'COMPLETED'],
  IN_PROGRESS: ['COMPLETED', 'ASSIGNED', 'CANCELLED'],
  CANCELLED: ['AVAILABLE'],
  COMPLETED: [],
};

missionsRouter.patch('/:id/status', requireAdmin, ah(async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(MISSION_STATUS) }), req.body);
  const mission = await prisma.mission.findUniqueOrThrow({ where: { id: String(req.params.id) }, include: { assignments: true } });
  if (mission.status === status) throw new HttpError(409, `Mission is already ${status}`);
  if (!TRANSITIONS[mission.status].includes(status)) throw new HttpError(409, `Cannot move a mission from ${mission.status} to ${status}`);
  if (['ASSIGNED', 'IN_PROGRESS', 'COMPLETED'].includes(status) && mission.assignments.length === 0) throw new HttpError(409, 'Assign at least one hunter first');

  let award = null;
  if (status === 'COMPLETED') {
    award = await prisma.$transaction(async (tx) => {
      await tx.mission.update({ where: { id: mission.id }, data: { status, completedAt: mission.completedAt ?? new Date() } });
      return awardMissionCompletion(mission.id, req.user!.id, tx);
    });
  } else {
    await prisma.mission.update({ where: { id: mission.id }, data: { status } });
  }
  await logActivity({ type: status === 'COMPLETED' ? 'MISSION_COMPLETED' : 'MISSION_STATUS', message: `Mission ${mission.code} moved to ${status.replace('_', ' ').toLowerCase()}`, missionId: mission.id, actorId: req.user!.id });
  const m = await prisma.mission.findUniqueOrThrow({ where: { id: mission.id }, include });
  res.json({ mission: missionSummary(m), award });
}));
