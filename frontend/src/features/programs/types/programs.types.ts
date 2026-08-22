export type ProgramStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE';

export interface FacultyOption {
  code: string;
  name: string;
}
export interface MajorOption {
  code: string;
  facultyCode: string;
  name: string;
}

/** @deprecated Compatibility-only shape. The API always returns no profiles. */
export interface CriteriaProfileOption {
  code: string;
  criterionCount: number;
  id: string;
  summary: string;
  title: string;
  universityYear: number;
  unresolvedQuestionCount: number;
  validationStatus: 'VALID' | 'BLOCKED';
  versionCode: string;
}
export interface CriteriaProfileItem {
  code: string;
  condition: string;
  evidence: string;
  group: 'MANDATORY' | 'PRIORITY';
  name: string;
  note: string | null;
  pointsDescription: string;
  ruleType: string;
  status: 'CONFIRMED' | 'OPEN';
}
export interface CriteriaProfileDetail extends CriteriaProfileOption {
  items: CriteriaProfileItem[];
  policies: string[];
  unresolvedQuestions: string[];
}

export interface ScoringRuleSetVersionOption {
  criterionCount: number;
  description: string;
  id: string;
  isSystemTemplate: boolean;
  majorCode?: string | null;
  managingDepartment?: string | null;
  name: string;
  programId: string;
  publicationScope?: 'SECTOR' | 'DEPARTMENT' | 'SCHOOL_WIDE' | null;
  templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;
  versionNumber: number;
}

export interface ProgramCreationOptions {
  existingCodes?: string[];
  faculties: FacultyOption[];
  majors: MajorOption[];
  scoringRuleSetVersions: ScoringRuleSetVersionOption[];
}

export interface ProgramSummary {
  code: string;
  cohortYear: number | null;
  createdAt: string;
  description: string;
  facultyCode: string;
  facultyName: string;
  id: string;
  majorCode: string;
  majorName: string;
  name: string;
  scoringRuleSetCount: number;
  status: ProgramStatus;
  totalKstnYears: number | null;
}

export interface CreateProgramInput {
  adminReason?: string;
  code: string;
  cohortYear: number;
  description: string;
  majorCode: string;
  name: string;
  scoringRuleSetVersionIds: string[];
  totalKstnYears: number;
}

export interface CreatedProgram {
  code: string;
  id: string;
  name: string;
  status: ProgramStatus;
  version: {
    cohortYear: number;
    id: string;
    scoringRuleSetVersionIds: string[];
    totalKstnYears: number;
    versionCode: string;
  };
  warnings: string[];
}
