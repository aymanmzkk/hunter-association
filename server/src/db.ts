import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

/** Licenses past their expiry date flip to EXPIRED. Run before any license read. */
export async function syncExpiredLicenses() {
  await prisma.hunterLicense.updateMany({
    where: { status: 'ACTIVE', expiresAt: { lt: new Date() } },
    data: { status: 'EXPIRED' },
  });
}

export async function logActivity(data: { type: string; message: string; hunterId?: string | null; missionId?: string | null; actorId?: string | null }) {
  await prisma.activityRecord.create({ data });
}
