export type ScoringCommentTargetType = 'RULE_SET' | 'CRITERION' | 'FORM_FIELD' | 'GENERAL';

export interface CommentAuthor {
  id: string;
  name: string;
  email?: string;
  roleName?: string;
}

export interface ScoringCommentReply {
  _id: string;
  author: CommentAuthor;
  content: string;
  createdAt: string;
}

export interface ScoringRuleSetComment {
  _id: string;
  ruleSetId: string;
  versionId?: string | null;
  targetType: ScoringCommentTargetType;
  targetId?: string | null;
  targetLabel?: string | null;
  content: string;
  author: CommentAuthor;
  replies: ScoringCommentReply[];
  isResolved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateScoringCommentInput {
  targetType?: ScoringCommentTargetType;
  targetId?: string;
  targetLabel?: string;
  content: string;
  versionId?: string;
}

export interface ReplyScoringCommentInput {
  content: string;
}

export interface ListScoringCommentsParams {
  versionId?: string;
  targetId?: string;
  targetType?: ScoringCommentTargetType;
}
