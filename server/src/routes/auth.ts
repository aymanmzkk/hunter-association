import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../db.js';
import { publicUser, requireAuth, signToken } from '../auth.js';
import { ah, HttpError, parse } from '../lib/http.js';

export const authRouter = Router();

authRouter.post('/login', ah(async (req, res) => {
  const { email, password } = parse(z.object({ email: z.string().email(), password: z.string().min(1) }), req.body);
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  // Same message for unknown email and wrong password: no account enumeration.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Invalid email or password');
  if (!user.active) throw new HttpError(403, 'This account has been deactivated by the Association');
  const updated = await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  res.json({ token: signToken(user.id), user: publicUser(updated) });
}));

authRouter.get('/me', requireAuth, ah(async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  res.json(publicUser(user));
}));

authRouter.post('/password', requireAuth, ah(async (req, res) => {
  const { current, next } = parse(z.object({ current: z.string().min(1), next: z.string().min(8, 'Use at least 8 characters') }), req.body);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
  if (!(await bcrypt.compare(current, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  res.json({ ok: true });
}));
