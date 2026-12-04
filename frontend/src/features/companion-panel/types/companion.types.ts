import type { RoleCode } from '@/features/auth/types/auth.types';

export const NOTE_COLORS = ['default', 'yellow', 'green', 'blue', 'purple', 'rose'] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export type CompanionTool = 'calendar' | 'notes' | 'tasks' | 'contacts' | 'messages';

export interface CompanionNote {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TaskSource = 'PERSONAL' | 'WORKFLOW';

export type WorkflowTaskStage =
  | 'CREATE_CYCLE'
  | 'REVIEW_APPLICATIONS'
  | 'SUBMIT_PROPOSAL'
  | 'ACADEMIC_AFFAIRS_REVIEW'
  | 'RECTOR_APPROVAL'
  | 'RETURN_RESULT'
  | 'ANNOUNCE_CLASS';

export type WorkflowTaskState = 'COMPLETED' | 'ACTIVE' | 'UPCOMING';

export interface CompanionTask {
  id: string;
  title: string;
  dueDate: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
  source?: TaskSource;
  programId?: string | null;
  programCode?: string | null;
  programName?: string | null;
  cycleId?: string | null;
  cycleName?: string | null;
  stage?: WorkflowTaskStage | null;
  stageState?: WorkflowTaskState | null;
  stepOrder?: number | null;
  totalSteps?: number | null;
  actionHref?: string | null;
  subtitle?: string | null;
  pendingCount?: number | null;
  requiresMyAction?: boolean;
}

export type CalendarItemSource = 'PERSONAL' | 'CYCLE' | 'TASK';

export type CalendarMilestoneType =
  'APPLICATION_START' | 'APPLICATION_END' | 'REVIEW_START' | 'REVIEW_END' | 'PUBLISHED';

export interface CalendarItem {
  id: string;
  source: CalendarItemSource;
  title: string;
  startTime: string;
  endTime: string;
  location: string | null;
  cycleId: string | null;
  programId: string | null;
  programName: string | null;
  taskId: string | null;
  isCompleted: boolean | null;
  milestoneType: CalendarMilestoneType | null;
  cycleStatus: 'DRAFT' | 'IN_PROGRESS' | 'ENDED' | null;
}

export interface SystemContact {
  id: string;
  name: string;
  email: string;
  role: RoleCode;
}

export interface PersonalContact {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  department: string | null;
}

export interface CompanionContacts {
  system: SystemContact[];
  personal: PersonalContact[];
}

export interface CreateNoteInput {
  title?: string;
  content: string;
  color?: NoteColor;
  isPinned?: boolean;
}

export type UpdateNoteInput = Partial<CreateNoteInput>;

export interface CreateTaskInput {
  title: string;
  dueDate?: string | null;
}

export interface UpdateTaskInput {
  title?: string;
  dueDate?: string | null;
  isCompleted?: boolean;
}

export interface CreateEventInput {
  title: string;
  startTime: string;
  endTime: string;
  location?: string | null;
}

export type UpdateEventInput = Partial<CreateEventInput>;

export interface CreateContactInput {
  name: string;
  email?: string | null;
  phone?: string | null;
  role?: string | null;
  department?: string | null;
}
