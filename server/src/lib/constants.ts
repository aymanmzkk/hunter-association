// Single source of truth for domain enumerations and game rules.
// The client mirrors these in client/src/lib/domain.ts.

export const ROLES = ['ADMIN', 'HUNTER'] as const;
export const SPECIALTIES = ['Beast Hunter', 'Treasure Hunter', 'Crime Hunter', 'Gourmet Hunter', 'Blacklist Hunter', 'Other'] as const;
export const NEN_TYPES = ['Enhancer', 'Transmuter', 'Emitter', 'Conjurer', 'Manipulator', 'Specialist'] as const;
export const HUNTER_STATUS = ['ACTIVE', 'INACTIVE', 'RETIRED'] as const;

export const MISSION_CATEGORIES = ['Investigation', 'Exploration', 'Rescue', 'Protection', 'Tracking', 'Elimination', 'Recovery', 'Special Operations'] as const;
export const DIFFICULTIES = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export const MISSION_STATUS = ['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export const LICENSE_STATUS = ['ACTIVE', 'SUSPENDED', 'EXPIRED'] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

/** XP granted to each assigned hunter when a mission is completed. */
export const XP_BY_DIFFICULTY: Record<Difficulty, number> = { E: 100, D: 250, C: 500, B: 1000, A: 2000, S: 4000 };
/** Reputation points (0..100 scale) granted on completion. */
export const REPUTATION_BY_DIFFICULTY: Record<Difficulty, number> = { E: 1, D: 2, C: 3, B: 4, A: 6, S: 10 };
/** Suggested Jenny reward when creating a mission (admin can override). */
export const SUGGESTED_REWARD: Record<Difficulty, number> = { E: 50_000, D: 200_000, C: 750_000, B: 3_000_000, A: 12_000_000, S: 50_000_000 };

/** XP-based ranks; a hunter holds the highest rank whose threshold they reach. */
export const RANKS = [
  { key: 'ROOKIE', name: 'Rookie Hunter', minXp: 0, stars: 0 },
  { key: 'LICENSED', name: 'Licensed Hunter', minXp: 1_000, stars: 0 },
  { key: 'VETERAN', name: 'Veteran Hunter', minXp: 4_000, stars: 0 },
  { key: 'SINGLE', name: 'Single Star Hunter', minXp: 10_000, stars: 1 },
  { key: 'DOUBLE', name: 'Double Star Hunter', minXp: 20_000, stars: 2 },
  { key: 'TRIPLE', name: 'Triple Star Hunter', minXp: 35_000, stars: 3 },
] as const;
export type RankKey = (typeof RANKS)[number]['key'];

export function rankFor(xp: number) {
  let idx = 0;
  RANKS.forEach((r, i) => { if (xp >= r.minXp) idx = i; });
  const current = RANKS[idx];
  const next = RANKS[idx + 1] ?? null;
  const progress = next ? (xp - current.minXp) / (next.minXp - current.minXp) : 1;
  return { ...current, index: idx, next, progress: Math.max(0, Math.min(1, progress)) };
}

/** XP interval [min, max) for a rank key — used to translate rank filters into SQL. */
export function rankRange(key: string): { gte: number; lt?: number } | null {
  const i = RANKS.findIndex((r) => r.key === key);
  if (i < 0) return null;
  const next = RANKS[i + 1];
  return next ? { gte: RANKS[i].minXp, lt: next.minXp } : { gte: RANKS[i].minXp };
}

export const ACHIEVEMENTS = [
  { key: 'FIRST_MISSION', name: 'First Mission', description: 'Complete your first mission for the Association.', icon: 'Flag', tier: 'BRONZE' },
  { key: 'MISSION_SPECIALIST', name: 'Mission Specialist', description: 'Complete 5 missions of the same category.', icon: 'Crosshair', tier: 'SILVER' },
  { key: 'VETERAN_HUNTER', name: 'Veteran Hunter', description: 'Complete 10 missions in total.', icon: 'Shield', tier: 'SILVER' },
  { key: 'ELITE_HUNTER', name: 'Elite Hunter', description: 'Reach Double Star rank (20,000 XP).', icon: 'Crown', tier: 'GOLD' },
  { key: 'MASTER_EXPLORATION', name: 'Master of Exploration', description: 'Complete 3 Exploration missions.', icon: 'Compass', tier: 'SILVER' },
  { key: 'HIGH_REPUTATION', name: 'High Reputation', description: 'Hold a reputation of 85 or more.', icon: 'Star', tier: 'GOLD' },
  { key: 'S_RANK_SURVIVOR', name: 'S-Rank Survivor', description: 'Complete an S-difficulty mission.', icon: 'Flame', tier: 'GOLD' },
  { key: 'STAR_HUNTER', name: 'Star Hunter', description: 'Earn your first star (10,000 XP).', icon: 'Sparkles', tier: 'SILVER' },
] as const;
