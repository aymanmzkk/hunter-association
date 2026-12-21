import { Router } from 'express';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { prisma, logActivity } from '../db.js';
import { publicUser, requireAdmin } from '../auth.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { REPORTS } from '../lib/reports.js';
import { ROLES } from '../lib/constants.js';

// ─────────────── Reports ───────────────
export const reportsRouter = Router();
reportsRouter.use(requireAdmin);
reportsRouter.get('/:id', ah(async (req, res) => {
  const build = REPORTS[String(req.params.id) as keyof typeof REPORTS];
  if (!build) throw new HttpError(404, 'Unknown report');
  res.json(await build(req.query as Record<string, unknown>));
}));

// ─────────────── Users ───────────────
export const usersRouter = Router();
usersRouter.use(requireAdmin);

usersRouter.get('/', ah(async (_req, res) => {
  const users = await prisma.user.findMany({ orderBy: [{ role: 'asc' }, { name: 'asc' }], include: { hunter: { select: { id: true, code: true, fullName: true, emblemColor: true, portraitUrl: true } } } });
  res.json(users.map((u) => ({ ...publicUser(u), hunter: u.hunter })));
}));

const userBody = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(ROLES),
  active: z.boolean(),
  hunterId: z.string().nullable().optional().transform((v) => v || null),
  password: z.string().min(8, 'Use at least 8 characters').optional().or(z.literal('')),
});

async function checkHunterLink(role: string, hunterId: string | null, userId?: string) {
  if (role === 'HUNTER' && !hunterId) throw new HttpError(400, 'A Hunter account must be linked to a Hunter record');
  if (hunterId) {
    const taken = await prisma.user.findFirst({ where: { hunterId, ...(userId ? { NOT: { id: userId } } : {}) } });
    if (taken) throw new HttpError(409, `That Hunter is already linked to ${taken.email}`);
  }
}

usersRouter.post('/', ah(async (req, res) => {
  const b = parse(userBody, req.body);
  if (!b.password) throw new HttpError(400, 'Password is required for new accounts');
  await checkHunterLink(b.role, b.hunterId);
  const u = await prisma.user.create({ data: { name: b.name, email: b.email, role: b.role, active: b.active, hunterId: b.hunterId, passwordHash: await bcrypt.hash(b.password, 10) } });
  await logActivity({ type: 'USER_CREATED', message: `Account ${u.email} created (${u.role.toLowerCase()})`, actorId: req.user!.id });
  res.status(201).json(publicUser(u));
}));

usersRouter.put('/:id', ah(async (req, res) => {
  const b = parse(userBody, req.body);
  if (String(req.params.id) === req.user!.id && (b.role !== 'ADMIN' || !b.active)) throw new HttpError(409, 'You cannot demote or deactivate your own account');
  await checkHunterLink(b.role, b.hunterId, String(req.params.id));
  const u = await prisma.user.update({
    where: { id: String(req.params.id) },
    data: { name: b.name, email: b.email, role: b.role, active: b.active, hunterId: b.hunterId, ...(b.password ? { passwordHash: await bcrypt.hash(b.password, 10) } : {}) },
  });
  await logActivity({ type: 'USER_UPDATED', message: `Account ${u.email} updated${b.password ? ' (password reset)' : ''}`, actorId: req.user!.id });
  res.json(publicUser(u));
}));

usersRouter.delete('/:id', ah(async (req, res) => {
  if (String(req.params.id) === req.user!.id) throw new HttpError(409, 'You cannot delete your own account');
  const u = await prisma.user.delete({ where: { id: String(req.params.id) } });
  await logActivity({ type: 'USER_DELETED', message: `Account ${u.email} deleted`, actorId: req.user!.id });
  res.json({ ok: true });
}));

// ─────────────── Settings & system ───────────────
export const DEFAULT_SETTINGS: Record<string, string> = {
  associationName: 'Hunter Association',
  motto: 'Registry & Operations System',
  defaultTheme: 'dark',
  licenseValidityYears: '5',
  deadlineWarningDays: '14',
};

export async function readSettings() {
  const rows = await prisma.setting.findMany();
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}

export const publicSettingsRouter = Router();
publicSettingsRouter.get('/', ah(async (_req, res) => {
  const s = await readSettings();
  res.json({ associationName: s.associationName, motto: s.motto, defaultTheme: s.defaultTheme, licenseValidityYears: s.licenseValidityYears, deadlineWarningDays: s.deadlineWarningDays });
}));

export const settingsRouter = Router();
settingsRouter.use(requireAdmin);
settingsRouter.put('/', ah(async (req, res) => {
  const b = parse(z.object({
    associationName: z.string().trim().min(2).max(60),
    motto: z.string().trim().max(80),
    defaultTheme: z.enum(['dark', 'light']),
    licenseValidityYears: z.coerce.number().int().min(1).max(20).transform(String),
    deadlineWarningDays: z.coerce.number().int().min(1).max(90).transform(String),
  }), req.body);
  for (const [key, value] of Object.entries(b)) await prisma.setting.upsert({ where: { key }, create: { key, value }, update: { value } });
  await logActivity({ type: 'SETTINGS_UPDATED', message: 'Application settings updated', actorId: req.user!.id });
  res.json(await readSettings());
}));

settingsRouter.get('/system', ah(async (_req, res) => {
  const dbUrl = process.env.DATABASE_URL ?? '';
  const dbFile = path.resolve(process.cwd(), 'prisma', dbUrl.replace(/^file:/, ''));
  const size = fs.existsSync(dbFile) ? fs.statSync(dbFile).size : null;
  const [users, hunters, missions, licenses, achievements, xpTx, activities, sampleHunters, sampleMissions] = await Promise.all([
    prisma.user.count(), prisma.hunter.count(), prisma.mission.count(), prisma.hunterLicense.count(), prisma.hunterAchievement.count(),
    prisma.xPTransaction.count(), prisma.activityRecord.count(), prisma.hunter.count({ where: { isSample: true } }), prisma.mission.count({ where: { isSample: true } }),
  ]);
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'node_modules/@prisma/client/package.json'), 'utf8'));
  res.json({
    database: { engine: 'SQLite', file: path.basename(dbFile), sizeBytes: size },
    runtime: { node: process.version, prisma: pkg.version, uptimeSeconds: Math.round(process.uptime()), platform: process.platform },
    counts: { users, hunters, missions, licenses, achievementsAwarded: achievements, xpTransactions: xpTx, activityRecords: activities },
    sample: { hunters: sampleHunters, missions: sampleMissions, userCreatedHunters: hunters - sampleHunters, userCreatedMissions: missions - sampleMissions },
  });
}));
