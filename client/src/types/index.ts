export type Role = 'ADMIN' | 'HUNTER';
export type MissionStatus = 'AVAILABLE' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type LicenseStatus = 'ACTIVE' | 'SUSPENDED' | 'EXPIRED';
export type HunterStatus = 'ACTIVE' | 'INACTIVE' | 'RETIRED';
export type Difficulty = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export interface User { id: string; email: string; name: string; role: Role; active: boolean; hunterId: string | null; lastLoginAt: string | null; createdAt: string }
export interface UserRow extends User { hunter: { id: string; code: string; fullName: string; emblemColor: string; portraitUrl: string | null } | null }

export interface RankInfo { key: string; name: string; stars: number; index?: number; progress: number; nextName: string | null; nextMinXp: number | null; minXp?: number }

export interface PortraitSubject { fullName: string; portraitUrl: string | null; emblemColor: string; nenType?: string }

export interface Hunter extends PortraitSubject {
  id: string; code: string; email: string; nenType: string; dateOfBirth: string | null; origin: string; registeredAt: string;
  specialty: string; xp: number; reputation: number; description: string; status: HunterStatus; isSample: boolean;
  rank: RankInfo; license: { id: string; number: string; status: LicenseStatus; issuedAt: string; expiresAt: string } | null;
  completedMissions: number; activeMissions: number; achievementCount?: number;
}

export interface MissionHunter extends PortraitSubject { id: string; code: string; specialty: string; assignedAt: string }
export interface Mission {
  id: string; code: string; title: string; description: string; category: string; difficulty: Difficulty; reward: number; xpReward: number;
  status: MissionStatus; createdAt: string; deadline: string | null; completedAt: string | null; isSample: boolean; hunters: MissionHunter[];
}
export interface Activity { id: string; type: string; message: string; createdAt: string; hunterId: string | null; missionId: string | null }
export interface AchievementDef { id: string; key: string; name: string; description: string; icon: string; tier: 'BRONZE' | 'SILVER' | 'GOLD' }
export interface XpTx { id: string; amount: number; reason: string; createdAt: string; missionId: string | null }

export interface HunterProfile extends Hunter {
  missions: Mission[]; achievements: (AchievementDef & { awardedAt: string })[]; xpLog: XpTx[]; activities: Activity[];
  account: { id: string; email: string; role: Role; active: boolean } | null;
}

export interface License {
  id: string; number: string; hunterId: string; issuedAt: string; expiresAt: string; status: LicenseStatus; suspensionReason: string | null; isSample: boolean;
  hunter: PortraitSubject & { id: string; code: string; specialty: string; nenType: string; status: HunterStatus };
}

export interface RankingRow extends PortraitSubject {
  position: number; id: string; code: string; specialty: string; nenType: string; xp: number; reputation: number; rank: RankInfo; completed: number;
  achievements: { key: string; name: string; icon: string; tier: string }[];
}

export interface ReportColumn { key: string; label: string; align?: 'left' | 'right' | 'center'; width?: number | '*' | 'auto'; format?: 'int' | 'jenny' | 'date' | 'percent' }
export interface ReportTable { title?: string; columns: ReportColumn[]; rows: Record<string, string | number | null>[]; totals?: Record<string, string | number | null> }
export interface ReportChart { title: string; type: 'bar' | 'doughnut' | 'line' | 'horizontalBar'; labels: string[]; datasets: { label: string; data: number[] }[] }
export interface ReportResult {
  id: string; title: string; subtitle: string; generatedAt: string; filters: { label: string; value: string }[];
  summary: { label: string; value: string | number; hint?: string }[]; tables: ReportTable[]; charts: ReportChart[]; highlights?: string[]; recordCount: number;
}

export interface AppSettings { associationName: string; motto: string; defaultTheme: 'dark' | 'light'; licenseValidityYears: string; deadlineWarningDays: string }
