import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma, logActivity, syncExpiredLicenses } from '../db.js';
import { requireAdmin } from '../auth.js';
import { ah, dateRange, HttpError, parse, str } from '../lib/http.js';

export const licensesRouter = Router();
licensesRouter.use(requireAdmin);

const include = { hunter: { select: { id: true, code: true, fullName: true, portraitUrl: true, emblemColor: true, specialty: true, nenType: true, status: true } } };

/** License number format: 287-YYYY-NNNN (prefix is the Association registry office). */
async function nextLicenseNumber(issuedAt: Date) {
  const count = await prisma.hunterLicense.count();
  for (let n = count + 1; ; n++) {
    const number = `287-${issuedAt.getUTCFullYear()}-${String(n).padStart(4, '0')}`;
    if (!(await prisma.hunterLicense.findUnique({ where: { number } }))) return number;
  }
}

licensesRouter.get('/', ah(async (req, res) => {
  await syncExpiredLicenses();
  const where: Prisma.HunterLicenseWhereInput = {};
  const q = str(req.query.q);
  if (q) where.OR = [{ number: { contains: q } }, { hunter: { fullName: { contains: q } } }];
  if (str(req.query.status)) where.status = str(req.query.status);
  if (str(req.query.specialty)) where.hunter = { specialty: str(req.query.specialty) };
  const issued = dateRange(req.query.issuedFrom, req.query.issuedTo);
  if (issued) where.issuedAt = issued;
  const expires = dateRange(req.query.expiresFrom, req.query.expiresTo);
  if (expires) where.expiresAt = expires;
  const sort = str(req.query.sort) ?? 'number';
  const orderBy: Prisma.HunterLicenseOrderByWithRelationInput = sort === 'expires' ? { expiresAt: 'asc' } : sort === 'issued' ? { issuedAt: 'desc' } : { number: 'asc' };
  res.json(await prisma.hunterLicense.findMany({ where, orderBy, include }));
}));

const dateStr = z.string().date().transform((v) => new Date(`${v}T00:00:00.000Z`));

licensesRouter.post('/', ah(async (req, res) => {
  const body = parse(z.object({ hunterId: z.string(), issuedAt: dateStr, expiresAt: dateStr }), req.body);
  if (body.expiresAt <= body.issuedAt) throw new HttpError(400, 'Expiration must be after the issue date');
  const hunter = await prisma.hunter.findUniqueOrThrow({ where: { id: body.hunterId }, include: { license: true } });
  if (hunter.license) throw new HttpError(409, `${hunter.fullName} already holds license ${hunter.license.number}`);
  const status = body.expiresAt < new Date() ? 'EXPIRED' : 'ACTIVE';
  const lic = await prisma.hunterLicense.create({ data: { ...body, status, number: await nextLicenseNumber(body.issuedAt) }, include });
  await logActivity({ type: 'LICENSE_ISSUED', message: `License ${lic.number} issued to ${hunter.fullName}`, hunterId: hunter.id, actorId: req.user!.id });
  res.status(201).json(lic);
}));

/** Edits dates. Moving the expiry into the future re-activates an EXPIRED (not a SUSPENDED) license. */
licensesRouter.put('/:id', ah(async (req, res) => {
  const body = parse(z.object({ issuedAt: dateStr, expiresAt: dateStr }), req.body);
  if (body.expiresAt <= body.issuedAt) throw new HttpError(400, 'Expiration must be after the issue date');
  const cur = await prisma.hunterLicense.findUniqueOrThrow({ where: { id: String(req.params.id) } });
  let status = cur.status;
  if (status !== 'SUSPENDED') status = body.expiresAt < new Date() ? 'EXPIRED' : 'ACTIVE';
  const lic = await prisma.hunterLicense.update({ where: { id: cur.id }, data: { ...body, status }, include });
  await logActivity({ type: 'LICENSE_UPDATED', message: `License ${lic.number} dates updated (expires ${body.expiresAt.toISOString().slice(0, 10)})`, hunterId: lic.hunterId, actorId: req.user!.id });
  res.json(lic);
}));

licensesRouter.post('/:id/suspend', ah(async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(3, 'Give a reason').max(300) }), req.body);
  const cur = await prisma.hunterLicense.findUniqueOrThrow({ where: { id: String(req.params.id) } });
  if (cur.status === 'SUSPENDED') throw new HttpError(409, 'License is already suspended');
  const lic = await prisma.hunterLicense.update({ where: { id: cur.id }, data: { status: 'SUSPENDED', suspensionReason: reason }, include });
  await logActivity({ type: 'LICENSE_SUSPENDED', message: `License ${lic.number} suspended — ${reason}`, hunterId: lic.hunterId, actorId: req.user!.id });
  res.json(lic);
}));

licensesRouter.post('/:id/reactivate', ah(async (req, res) => {
  const cur = await prisma.hunterLicense.findUniqueOrThrow({ where: { id: String(req.params.id) } });
  if (cur.status === 'ACTIVE') throw new HttpError(409, 'License is already active');
  if (cur.expiresAt < new Date()) throw new HttpError(409, 'License is past its expiration date — extend it first');
  const lic = await prisma.hunterLicense.update({ where: { id: cur.id }, data: { status: 'ACTIVE', suspensionReason: null }, include });
  await logActivity({ type: 'LICENSE_REACTIVATED', message: `License ${lic.number} reactivated`, hunterId: lic.hunterId, actorId: req.user!.id });
  res.json(lic);
}));

licensesRouter.delete('/:id', ah(async (req, res) => {
  const lic = await prisma.hunterLicense.delete({ where: { id: String(req.params.id) }, include });
  await logActivity({ type: 'LICENSE_REVOKED', message: `License ${lic.number} revoked from ${lic.hunter.fullName}`, hunterId: lic.hunterId, actorId: req.user!.id });
  res.json({ ok: true });
}));
