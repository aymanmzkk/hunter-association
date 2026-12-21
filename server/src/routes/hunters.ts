import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma, logActivity, syncExpiredLicenses } from '../db.js';
import { requireAdmin } from '../auth.js';
import { ah, HttpError, parse, str } from '../lib/http.js';
import { HUNTER_STATUS, NEN_TYPES, SPECIALTIES, rankRange } from '../lib/constants.js';
import { hunterInclude, hunterSummary, missionSummary } from '../lib/serialize.js';

export const huntersRouter = Router();
export const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #3fa34d');
const optDate = z.union([z.string().date(), z.literal(''), z.null()]).optional().transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : null));

export const hunterBody = z.object({
  fullName: z.string().trim().min(2, 'Name is too short').max(80),
  email: z.string().trim().toLowerCase().email(),
  origin: z.string().trim().min(2).max(80),
  specialty: z.enum(SPECIALTIES),
  nenType: z.enum(NEN_TYPES),
  emblemColor: hex,
  dateOfBirth: optDate,
  reputation: z.coerce.number().int().min(0).max(100),
  description: z.string().max(1200).default(''),
  status: z.enum(HUNTER_STATUS),
  portraitUrl: z.union([z.string().trim().url(), z.string().startsWith('/uploads/'), z.literal(''), z.null()]).optional().transform((v) => v || null),
});

async function nextHunterCode() {
  const all = await prisma.hunter.findMany({ select: { code: true } });
  const max = all.reduce((m, h) => Math.max(m, Number(h.code.replace(/\D/g, '')) || 0), 0);
  return `HA-${String(max + 1).padStart(4, '0')}`;
}

huntersRouter.get('/', ah(async (req, res) => {
  await syncExpiredLicenses();
  const q = str(req.query.q);
  const where: Prisma.HunterWhereInput = {};
  if (q) where.OR = [{ fullName: { contains: q } }, { code: { contains: q } }, { email: { contains: q } }, { origin: { contains: q } }];
  if (str(req.query.specialty)) where.specialty = str(req.query.specialty);
  if (str(req.query.status)) where.status = str(req.query.status);
  const rr = str(req.query.rank) ? rankRange(str(req.query.rank)!) : null;
  if (rr) where.xp = rr;
  if (str(req.query.license)) where.license = { status: str(req.query.license) };

  const sortMap: Record<string, Prisma.HunterOrderByWithRelationInput> = {
    name: { fullName: 'asc' }, xp: { xp: 'desc' }, reputation: { reputation: 'desc' }, newest: { registeredAt: 'desc' }, oldest: { registeredAt: 'asc' }, code: { code: 'asc' },
  };
  const orderBy = sortMap[str(req.query.sort) ?? 'code'] ?? sortMap.code;
  const hunters = await prisma.hunter.findMany({ where, orderBy, include: hunterInclude });
  res.json(hunters.map(hunterSummary));
}));

huntersRouter.get('/:id', ah(async (req, res) => {
  await syncExpiredLicenses();
  res.json(await hunterProfile(String(req.params.id)));
}));

export async function hunterProfile(id: string) {
  const h = await prisma.hunter.findUnique({
    where: { id },
    include: {
      ...hunterInclude,
      assignments: { include: { mission: { include: { assignments: { include: { hunter: true } } } } }, orderBy: { assignedAt: 'desc' } },
      achievements: { include: { achievement: true }, orderBy: { awardedAt: 'desc' } },
      xpLog: { orderBy: { createdAt: 'desc' }, take: 30 },
      activities: { orderBy: { createdAt: 'desc' }, take: 25 },
      user: { select: { id: true, email: true, role: true, active: true } },
    },
  });
  if (!h) throw new HttpError(404, 'Hunter not found');
  return {
    ...hunterSummary(h),
    missions: h.assignments.map((a) => missionSummary(a.mission)),
    achievements: h.achievements.map((a) => ({ ...a.achievement, awardedAt: a.awardedAt })),
    xpLog: h.xpLog,
    activities: h.activities,
    account: h.user,
  };
}

huntersRouter.post('/', requireAdmin, ah(async (req, res) => {
  const data = parse(hunterBody, req.body);
  const hunter = await prisma.hunter.create({ data: { ...data, code: await nextHunterCode() } });
  await logActivity({ type: 'HUNTER_CREATED', message: `${hunter.fullName} registered as ${hunter.code}`, hunterId: hunter.id, actorId: req.user!.id });
  res.status(201).json(await hunterProfile(hunter.id));
}));

huntersRouter.put('/:id', requireAdmin, ah(async (req, res) => {
  const data = parse(hunterBody, req.body);
  const hunter = await prisma.hunter.update({ where: { id: String(req.params.id) }, data });
  await logActivity({ type: 'HUNTER_UPDATED', message: `${hunter.fullName}'s record was updated`, hunterId: hunter.id, actorId: req.user!.id });
  res.json(await hunterProfile(hunter.id));
}));

/** Deleting a hunter cascades to license, assignments, achievements and XP log; a linked login is unlinked, not deleted. */
huntersRouter.delete('/:id', requireAdmin, ah(async (req, res) => {
  const hunter = await prisma.hunter.delete({ where: { id: String(req.params.id) } });
  await logActivity({ type: 'HUNTER_DELETED', message: `${hunter.fullName} (${hunter.code}) was removed from the registry`, actorId: req.user!.id });
  res.json({ ok: true });
}));

/** Portrait upload as a data URL (PNG/JPEG/WebP, ≤ 2 MB), stored on disk under /uploads. */
export async function savePortrait(dataUrl: string) {
  const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, 'Upload a PNG, JPEG or WebP image');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 2 * 1024 * 1024) throw new HttpError(400, 'Image must be 2 MB or smaller');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const name = `${crypto.randomUUID()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return `/uploads/${name}`;
}

huntersRouter.post('/:id/portrait', requireAdmin, ah(async (req, res) => {
  const { dataUrl } = parse(z.object({ dataUrl: z.string() }), req.body);
  const url = await savePortrait(dataUrl);
  await prisma.hunter.update({ where: { id: String(req.params.id) }, data: { portraitUrl: url } });
  res.json({ portraitUrl: url });
}));
