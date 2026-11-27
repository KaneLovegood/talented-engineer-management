import type { PublicationScope } from './scoring.types';

export type CollaboratorRole = 'EDITOR' | 'COMMENTER';
export type ScopeGeneralAccessMode = 'RESTRICTED' | 'IN_SCOPE';

export interface CurrentUserRuleSetPermissions {
  isOwner: boolean;
  canEdit: boolean;
  canComment: boolean;
  canManageSharing: boolean;
  canRequestAccess: boolean;
}

export interface CollaboratorItem {
  id: string;
  institutionalCode: string;
  name: string;
  email: string;
  role: CollaboratorRole;
}

export interface RuleSetSharingInfo {
  ruleSetId: string;
  ruleSetName: string;
  owner: {
    id: string;
    name: string;
    email: string;
    institutionalCode: string;
  };
  editorCodes: string[];
  commenterCodes: string[];
  canAnyoneEdit: boolean;
  canAnyoneComment: boolean;
  collaborators: CollaboratorItem[];
  pendingRequestsCount: number;
  publicationScope?: PublicationScope;
  managingDepartment?: string;
  majorCode?: string;
  majorName?: string;
  currentUserPermissions?: CurrentUserRuleSetPermissions;
}

export interface CollaboratorPermissionItem {
  code: string;
  role: 2 | 3;
}

export interface UpdateRuleSetSharingInput {
  collaborators?: CollaboratorPermissionItem[];
  editorCodes?: string[];
  commenterCodes?: string[];
  canAnyoneEdit?: boolean;
  canAnyoneComment?: boolean;
  notify?: boolean;
  message?: string;
  notifiedCodes?: string[];
}

export interface ShareUserSearchItem {
  id: string;
  institutionalCode: string;
  name: string;
  email: string;
  role: string;
}

export interface RuleSetAccessRequest {
  _id: string;
  ruleSetId: string;
  requesterId: string;
  requesterCode: string;
  requesterEmail: string;
  requesterName: string;
  requestType: 'EDIT' | 'COMMENT';
  note?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface CreateRuleSetAccessRequestInput {
  requestType: 'EDIT' | 'COMMENT';
  note?: string;
}

export interface ReviewRuleSetAccessRequestInput {
  action: 'APPROVE' | 'REJECT';
  note?: string;
}
