export type LandingThemePreference = 'system' | 'light' | 'dark';

export type LandingCyclePhase = 'ACCEPTING' | 'PAUSED' | 'REVIEWING' | 'UPCOMING';

export type LandingCycleType =
  'ADMISSION' | 'COMPLETION' | 'PROMOTION' | 'SUPPLEMENTARY_RECRUITMENT';

export interface LandingActiveCycle {
  academicYear: string;
  applicationEndAt: string;
  applicationStartAt: string;
  description: string | null;
  entryCohortCode: string | null;
  id: string;
  intakePaused: boolean;
  majorName: string | null;
  name: string;
  phase: LandingCyclePhase;
  programName: string | null;
  roundNumber: number;
  type: LandingCycleType;
}

export interface LandingSystemInfo {
  address: string;
  admissionFanpageUrl?: string;
  admissionHandbookUrl?: string;
  admissionZaloGroupUrl?: string;
  contactEmail: string;
  contactPhone: string;
  copyrightText: string;
  facultyName: string;
  institutionName: string;
  logoUrl: string;
  shortName: string;
  systemName: string;
}
