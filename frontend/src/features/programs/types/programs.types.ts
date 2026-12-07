export type ProgramStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE';

export type AcademicAffairsActionStatus =
  'SUBMITTED_TO_ACADEMIC_AFFAIRS' | 'WAITING_ACADEMIC_AFFAIRS_RETURN' | 'SUBMITTED_TO_RECTOR';

export interface PendingAcademicAffairsAction {
  cycleId: string;
  cycleName: string;
  primaryClassId?: string | null;
  status: AcademicAffairsActionStatus;
}

export interface FacultyOption {
  code: string;
  name: string;
}

export interface MajorOption {
  classCodePrefix?: string;
  code: string;
  facultyCode: string;
  name: string;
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
}

export interface ProgramSummary {
  code: string;
  createdAt: string;
  description: string;
  entryCohortCode: string;
  entryYear: number;
  facultyCode: string;
  facultyName: string;
  id: string;
  majorCode: string;
  majorName: string;
  name: string;
  pendingAcademicAffairsAction?: PendingAcademicAffairsAction | null;
  status: ProgramStatus;
  totalClassCapacity?: number;
  talentedEngineerYear: number;
}

export interface ProgramDeletionImpact {
  applicationCount: number;
  classCount: number;
  cycleCounts: { draft: number; inProgress: number; published: number; total: number };
  enrollmentCount: number;
  progressionHistoryCount: number;
  scoringVersions: string[];
}

export interface CreateProgramInput {
  adminReason?: string;
  classes: Array<{ capacity: number; code: string }>;
  code: string;
  description: string;
  entryCohortCode: string;
  majorCode: string;
  name: string;
  status?: ProgramStatus;
}

export interface UpdateProgramInput {
  code?: string;
  description?: string;
  entryCohortCode?: string;
  facultyCode?: string;
  majorCode?: string;
  name?: string;
  talentedEngineerYear?: number;
}

export interface CreatedProgram {
  code: string;
  entryCohortCode: string;
  entryYear: number;
  id: string;
  name: string;
  status: ProgramStatus;
  talentedEngineerYear: number;
  warnings: string[];
}

// ----------------------------------------------------
// Program Classes & Enrollment Management Types
// ----------------------------------------------------

export interface ProgramClass {
  _id?: string;
  code: string;
  createdAt?: string;
  capacity: number;
  homeroomTeacherName?: string | null;
  id: string;
  memberCount: number;
  name: string;
  programId: string;
  isAnnounced?: boolean;
  announcedAt?: string | null;
  updatedAt?: string;
}

export interface CreateProgramClassInput {
  adminReason?: string;
  capacity: number;
  code: string;
  homeroomTeacherName?: string;
  name: string;
}

export interface UpdateProgramClassInput {
  adminReason?: string;
  capacity?: number;
  code?: string;
  homeroomTeacherName?: string;
  name?: string;
}

export interface ClassStudent {
  avatarUrl?: string | null;
  classId: string | null;
  className?: string | null;
  cohort?: string | null;
  currentKstnYear?: number;
  dateOfBirth?: string | null;
  enrollmentId: string;
  evaluationStatus?: 'APPROVED' | 'REJECTED' | 'UNSUBMITTED' | null;
  id: string;
  institutionalEmail?: string;
  name: string;
  phone?: string | null;
  placeOfBirth?: string | null;
  publishedFields?: string[];
  specialization?: string | null;
  studentCode: string;
}

export interface ClassStudentApplicationSummary {
  attemptNumber: number;
  criteriaCount: number;
  cycleAcademicYear: string | null;
  cycleId: string;
  cycleName: string;
  cycleRoundNumber: number;
  cycleType: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
  evidenceCount: number;
  hasApplicationForm: boolean;
  hasPaperForm: boolean;
  hasStudyPlan: boolean;
  id: string;
  outcomeStatus: string | null;
  rank: number | null;
  status: string;
  submissionMethod: 'ONLINE' | 'PAPER';
  submittedAt: string | null;
  totalScore: number;
}

export interface ClassStudentDetail extends ClassStudent {
  applications?: ClassStudentApplicationSummary[];
}

export interface ListClassStudentsResponse {
  items: ClassStudent[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
}

export interface PaginatedProgramsResponse {
  items: ProgramSummary[];
  pagination: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    limit: number;
    page: number;
    total: number;
    totalPages: number;
  };
  pendingActionCount?: number;
}

export interface ListProgramsParams {
  cohort?: string;
  facultyCode?: string;
  limit?: number;
  majorCode?: string;
  page?: number;
  q?: string;
  status?: string;
  year?: string;
}

export interface ListClassStudentsParams {
  limit?: number;
  page?: number;
  q?: string;
}

export interface MoveEnrollmentInput {
  adminReason?: string;
  classId: string | null;
  expectedClassId: string | null;
}

export interface UpdateClassStudentInput {
  adminReason?: string;
  dateOfBirth?: string;
  name?: string;
  phone?: string;
}

export interface StudentProfile {
  avatarUrl?: string | null;
  className?: string | null;
  cohort?: string | null;
  currentKstnYear?: number | null;
  dateOfBirth?: string | null;
  id: string;
  institutionalEmail?: string;
  name: string;
  phone?: string | null;
  placeOfBirth?: string | null;
  publishedFields?: string[];
  specialization?: string | null;
  studentCode: string;
}

export interface UpdateMyProfileInput {
  className?: string;
  dateOfBirth?: string;
  phone?: string;
  placeOfBirth?: string;
  publishedFields?: string[];
  specialization?: string;
}

export interface MyClassInfo {
  class: {
    capacity?: number | null;
    code: string | null;
    homeroomTeacherName?: string | null;
    id: string;
    name: string | null;
  } | null;
  currentKstnYear?: number | null;
  enrollmentId: string | null;
  program: {
    code: string | null;
    entryCohortCode: string | null;
    id: string;
    name: string | null;
  } | null;
  removedInfo?: {
    className: string;
    programName: string;
  } | null;
}
