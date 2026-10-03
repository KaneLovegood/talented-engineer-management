export interface NotificationData {
  cycleId?: string;
  applicationId?: string;
  score?: number;
  result?: string;
  facultyCode?: string;
  majorCode?: string;
  programName?: string;
  cycleName?: string;
  studentName?: string;
  [key: string]: unknown;
}

export interface NotificationResponse {
  id: string;
  type:
    | 'CYCLE_OPENED'
    | 'APPLICATION_SUBMITTED'
    | 'APPLICATION_APPROVED'
    | 'APPLICATION_NEEDS_SUPPLEMENT';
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
