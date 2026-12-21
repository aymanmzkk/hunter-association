import { Router } from 'express';
import { z } from 'zod';
import { prisma, logActivity, syncExpiredLicenses } from '../db.js';
import { ah, HttpError, parse } from '../lib/http.js';
import { hunterProfile, savePortrait } from './hunters.js';

/** Endpoints a Hunter uses for their own record. The hunter id always comes from the session, never from the request. */
export const meRouter = Router();

function ownHunterId(req: Express.Request) {
  const id = req.user?.hunterId;
  if (!id) throw new HttpError(404, 'No Hunter record is linked to this account');
  return id;
}

meRouter.get('/hunter', ah(async (req, res) => {
  await syncExpiredLicenses();
  res.json(await hunterProfile(ownHunterId(req)));
}));

const selfEdit = z.object({
  origin: z.string().trim().min(2).max(80),
  description: z.string().max(1200),
  dateOfBirth: z.union([z.string().date(), z.literal(''), z.null()]).optional().transform((v) => (v ? new Date(`${v}T00:00:00.000Z`) : null)),
});

meRouter.patch('/hunter', ah(async (req, res) => {
  const id = ownHunterId(req);
  const data = parse(selfEdit, req.body);
  const h = await prisma.hunter.update({ where: { id }, data });
  await logActivity({ type: 'PROFILE_UPDATED', message: `${h.fullName} updated their profile`, hunterId: id, actorId: req.user!.id });
  res.json(await hunterProfile(id));
}));

meRouter.post('/hunter/portrait', ah(async (req, res) => {
  const id = ownHunterId(req);
  const { dataUrl } = parse(z.object({ dataUrl: z.string() }), req.body);
  const url = await savePortrait(dataUrl);
  await prisma.hunter.update({ where: { id }, data: { portraitUrl: url } });
  res.json({ portraitUrl: url });
}));
