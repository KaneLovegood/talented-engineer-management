export interface SupplementDetail {
  criterionCode?: string;
  criterionName: string;
  comment?: string | null;
}

export interface NotificationData {
  cycleId?: string;
  applicationId?: string;
  submissionRevision?: number;
  classId?: string;
  className?: string;
  classCode?: string;
  reason?: string;
  score?: number;
  result?: string;
  facultyCode?: string;
  majorCode?: string;
  programName?: string;
  cycleName?: string;
  studentName?: string;
  supplementItems?: string[];
  supplementDetails?: SupplementDetail[];
  [key: string]: unknown;
}

export interface NotificationResponse {
  id: string;
  type:
    | 'CYCLE_OPENED'
    | 'APPLICATION_SUBMITTED'
    | 'APPLICATION_RESUBMITTED'
    | 'APPLICATION_APPROVED'
    | 'APPLICATION_REJECTED'
    | 'APPLICATION_NEEDS_SUPPLEMENT'
    | 'APPLICATION_REMINDER'
    | 'PASSWORD_RESET'
    | 'STUDENT_ADDED_TO_CLASS'
    | 'STUDENT_REMOVED_FROM_CLASS'
    | 'CYCLE_PROPOSAL_SUBMITTED'
    | 'CYCLE_PROPOSAL_FORWARDED'
    | 'CYCLE_PROPOSAL_DECIDED_BY_RECTOR'
    | 'CYCLE_PROPOSAL_RESULT_RETURNED'
    | 'CYCLE_PROPOSAL_APPROVED_BY_RECTOR'
    | 'CYCLE_PROPOSAL_REJECTED'
    | 'CYCLE_PROPOSAL_PUBLISHED'
    | 'RULE_SET_SHARED'
    | 'RULE_SET_ACCESS_REQUESTED'
    | 'RULE_SET_ACCESS_REVIEWED';
  title: string;
  message: string;
  data: NotificationData;
  read: boolean;
  createdAt: string;
  readAt: string | null;
}

export interface UnreadCountResponse {
  count: number;
}
