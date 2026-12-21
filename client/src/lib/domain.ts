// Mirrors server/src/lib/constants.ts (display metadata only — rules live on the server).
export const SPECIALTIES = ['Beast Hunter', 'Treasure Hunter', 'Crime Hunter', 'Gourmet Hunter', 'Blacklist Hunter', 'Other'] as const;
export const NEN_TYPES = ['Enhancer', 'Transmuter', 'Emitter', 'Conjurer', 'Manipulator', 'Specialist'] as const;
export const HUNTER_STATUS = ['ACTIVE', 'INACTIVE', 'RETIRED'] as const;
export const MISSION_CATEGORIES = ['Investigation', 'Exploration', 'Rescue', 'Protection', 'Tracking', 'Elimination', 'Recovery', 'Special Operations'] as const;
export const DIFFICULTIES = ['E', 'D', 'C', 'B', 'A', 'S'] as const;
export const MISSION_STATUS = ['AVAILABLE', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export const LICENSE_STATUS = ['ACTIVE', 'SUSPENDED', 'EXPIRED'] as const;

export const XP_BY_DIFFICULTY = { E: 100, D: 250, C: 500, B: 1000, A: 2000, S: 4000 } as const;
export const SUGGESTED_REWARD = { E: 50_000, D: 200_000, C: 750_000, B: 3_000_000, A: 12_000_000, S: 50_000_000 } as const;

export const RANKS = [
  { key: 'ROOKIE', name: 'Rookie Hunter', minXp: 0, stars: 0 },
  { key: 'LICENSED', name: 'Licensed Hunter', minXp: 1_000, stars: 0 },
  { key: 'VETERAN', name: 'Veteran Hunter', minXp: 4_000, stars: 0 },
  { key: 'SINGLE', name: 'Single Star Hunter', minXp: 10_000, stars: 1 },
  { key: 'DOUBLE', name: 'Double Star Hunter', minXp: 20_000, stars: 2 },
  { key: 'TRIPLE', name: 'Triple Star Hunter', minXp: 35_000, stars: 3 },
] as const;

/** Difficulty colours run cool → hot, ending in scarlet for S. */
export const DIFFICULTY_META: Record<string, { color: string; label: string }> = {
  E: { color: 'var(--muted)', label: 'Routine' },
  D: { color: 'var(--blue)', label: 'Standard' },
  C: { color: 'var(--green)', label: 'Skilled' },
  B: { color: 'var(--amber)', label: 'Dangerous' },
  A: { color: 'var(--magenta)', label: 'Severe' },
  S: { color: 'var(--scarlet)', label: 'Catastrophic' },
};

export const SPECIALTY_COLOR: Record<string, string> = {
  'Beast Hunter': '#4cb85d', 'Treasure Hunter': '#e7a03c', 'Crime Hunter': '#6f8fd0',
  'Gourmet Hunter': '#c9a227', 'Blacklist Hunter': '#e0503f', Other: '#9aa3a8',
};

export const NEN_COLOR: Record<string, string> = {
  Enhancer: '#4cb85d', Transmuter: '#7cbce3', Emitter: '#e7a03c', Conjurer: '#e0503f', Manipulator: '#cf5cb5', Specialist: '#e02e48',
};

export const STATUS_META: Record<string, { label: string; color: string }> = {
  AVAILABLE: { label: 'Available', color: 'var(--blue)' },
  ASSIGNED: { label: 'Assigned', color: 'var(--navy)' },
  IN_PROGRESS: { label: 'In Progress', color: 'var(--amber)' },
  COMPLETED: { label: 'Completed', color: 'var(--green)' },
  CANCELLED: { label: 'Cancelled', color: 'var(--muted)' },
  ACTIVE: { label: 'Active', color: 'var(--green)' },
  SUSPENDED: { label: 'Suspended', color: 'var(--scarlet)' },
  EXPIRED: { label: 'Expired', color: 'var(--amber)' },
  INACTIVE: { label: 'Inactive', color: 'var(--muted)' },
  RETIRED: { label: 'Retired', color: 'var(--gold)' },
};

/** Chart palette (works on both themes). */
export const CHART_COLORS = ['#e02e48', '#4cb85d', '#7cbce3', '#e7a03c', '#cf5cb5', '#9aa3a8', '#6f8fd0', '#5b5752'];
