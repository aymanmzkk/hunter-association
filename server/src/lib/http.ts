import type { NextFunction, Request, Response, RequestHandler } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { Prisma } from '@prisma/client';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Wraps async handlers so thrown errors reach the error middleware. */
export const ah = (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next); };

export function parse<T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  return schema.parse(data);
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Validation failed', fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return res.status(409).json({ error: `A record with this ${(err.meta?.target as string[] | undefined)?.join(', ') ?? 'value'} already exists` });
    if (err.code === 'P2025') return res.status(404).json({ error: 'Record not found' });
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}

/** Parses ?from=YYYY-MM-DD&to=YYYY-MM-DD into an inclusive Prisma date filter. */
export function dateRange(from?: unknown, to?: unknown): { gte?: Date; lte?: Date } | undefined {
  const r: { gte?: Date; lte?: Date } = {};
  if (typeof from === 'string' && from) r.gte = new Date(`${from}T00:00:00.000Z`);
  if (typeof to === 'string' && to) r.lte = new Date(`${to}T23:59:59.999Z`);
  if (r.gte && isNaN(+r.gte)) throw new HttpError(400, 'Invalid "from" date');
  if (r.lte && isNaN(+r.lte)) throw new HttpError(400, 'Invalid "to" date');
  return r.gte || r.lte ? r : undefined;
}

export const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
