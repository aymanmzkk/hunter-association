import type { Hunter, HunterLicense, Mission, MissionAssignment } from '@prisma/client';
import { rankFor, XP_BY_DIFFICULTY, type Difficulty } from './constants.js';

type HunterWith = Hunter & { license?: HunterLicense | null; assignments?: (MissionAssignment & { mission: Mission })[]; _count?: { achievements?: number } };

export function hunterSummary(h: HunterWith) {
  const rank = rankFor(h.xp);
  const missions = h.assignments?.map((a) => a.mission) ?? [];
  return {
    id: h.id, code: h.code, fullName: h.fullName, email: h.email, portraitUrl: h.portraitUrl, emblemColor: h.emblemColor,
    nenType: h.nenType, dateOfBirth: h.dateOfBirth, origin: h.origin, registeredAt: h.registeredAt, specialty: h.specialty,
    xp: h.xp, reputation: h.reputation, description: h.description, status: h.status, isSample: h.isSample,
    rank: { key: rank.key, name: rank.name, stars: rank.stars, index: rank.index, progress: rank.progress, nextName: rank.next?.name ?? null, nextMinXp: rank.next?.minXp ?? null, minXp: rank.minXp },
    license: h.license ? { id: h.license.id, number: h.license.number, status: h.license.status, issuedAt: h.license.issuedAt, expiresAt: h.license.expiresAt } : null,
    completedMissions: missions.filter((m) => m.status === 'COMPLETED').length,
    activeMissions: missions.filter((m) => m.status === 'ASSIGNED' || m.status === 'IN_PROGRESS').length,
    achievementCount: h._count?.achievements ?? undefined,
  };
}

export function missionSummary(m: Mission & { assignments?: (MissionAssignment & { hunter: Hunter })[] }) {
  return {
    ...m,
    xpReward: XP_BY_DIFFICULTY[m.difficulty as Difficulty],
    assignments: undefined,
    hunters: (m.assignments ?? []).map((a) => ({ id: a.hunter.id, code: a.hunter.code, fullName: a.hunter.fullName, portraitUrl: a.hunter.portraitUrl, emblemColor: a.hunter.emblemColor, specialty: a.hunter.specialty, assignedAt: a.assignedAt })),
  };
}

export const hunterInclude = { license: true, assignments: { include: { mission: true } }, _count: { select: { achievements: true } } } as const;
