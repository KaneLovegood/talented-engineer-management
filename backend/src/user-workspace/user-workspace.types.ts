import type { RoleCode } from '../auth/auth.types';

export const NOTE_COLORS = ['default', 'yellow', 'green', 'blue', 'purple', 'rose'] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];
export const WORKSPACE_LIMITS = {
  notes: 200,
  tasks: 500,
  events: 500,
  contacts: 200,
  calendarRangeDays: 62,
} as const;

export interface NoteResponse {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskResponse {
  id: string;
  title: string;
  dueDate: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
}

export type CalendarItemSource = 'PERSONAL' | 'CYCLE' | 'TASK';

export type CalendarMilestoneType =
  'APPLICATION_START' | 'APPLICATION_END' | 'REVIEW_START' | 'REVIEW_END' | 'PUBLISHED';

export interface CalendarItemResponse {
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

export interface SystemContactResponse {
  id: string;
  name: string;
  email: string;
  role: RoleCode;
}

export interface PersonalContactResponse {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: string | null;
  department: string | null;
}

export interface ContactsResponse {
  system: SystemContactResponse[];
  personal: PersonalContactResponse[];
}
