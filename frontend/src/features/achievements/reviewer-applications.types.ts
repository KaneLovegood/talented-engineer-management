export type ReviewDecision = "APPROVED" | "REJECTED" | "NEEDS_SUPPLEMENT";
export type ReviewerApplicationStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "RESUBMITTED"
  | "NEEDS_SUPPLEMENT"
  | "SCORED";

export interface ReviewerApplicationSummary {
  id: string;
  student: { id: string; institutionalCode: string; name: string };
  cycleId: string;
  majorCode: string;
  programCode: string | null;
  status: ReviewerApplicationStatus;
  totalScore: string;
  submittedAt: string | null;
  updatedAt: string;
  version: number;
}

export interface ReviewHistoryEntry {
  reviewerId: string;
  reviewerRole: "MAJOR_HEAD" | "KSTN_PROGRAM_COORDINATOR";
  decision: ReviewDecision;
  comment: string;
  reviewedAt: string;
}

export interface ReviewerAchievement {
  id: string;
  sourceAchievementId: string;
  criterionCode: string;
  snapshot: {
    title?: string;
    issuer?: string;
    issuedDate?: string;
    numericValue?: number | null;
    textValue?: string | null;
    level?: string | null;
    files?: Array<{ fileId: string; originalName: string; url: string }>;
  };
  reviewStatus: "PENDING" | ReviewDecision;
  reviewHistory: ReviewHistoryEntry[];
}

export interface ReviewerApplicationDetail extends ReviewerApplicationSummary {
  achievements: ReviewerAchievement[];
}

export interface ReviewerApplicationPage {
  items: ReviewerApplicationSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface PendingReview {
  achievementId: string;
  decision: ReviewDecision;
  comment?: string;
}
