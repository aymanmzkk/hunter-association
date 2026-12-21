import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from './db.js';

const SECRET = process.env.JWT_SECRET || 'dev-only-change-me';
if (!process.env.JWT_SECRET) console.warn('[auth] JWT_SECRET not set — using an insecure development secret.');

export interface AuthUser { id: string; role: 'ADMIN' | 'HUNTER'; hunterId: string | null; name: string; email: string }
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user?: AuthUser } }
}

export function signToken(userId: string) {
  return jwt.sign({ sub: userId }, SECRET, { expiresIn: '12h' });
}

/** Verifies the bearer token and re-reads the user, so deactivated accounts are rejected immediately. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, SECRET) as { sub: string };
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.active) return res.status(401).json({ error: 'Account inactive or not found' });
    req.user = { id: user.id, role: user.role as AuthUser['role'], hunterId: user.hunterId, name: user.name, email: user.email };
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired — please sign in again' });
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user?.role !== 'ADMIN') return res.status(403).json({ error: 'Administrator clearance required' });
  next();
}

/** Strips secrets from a user row before it leaves the server. */
export function publicUser(u: { id: string; email: string; name: string; role: string; active: boolean; hunterId: string | null; lastLoginAt: Date | null; createdAt: Date }) {
  const { id, email, name, role, active, hunterId, lastLoginAt, createdAt } = u;
  return { id, email, name, role, active, hunterId, lastLoginAt, createdAt };
}
