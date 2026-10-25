export interface CollaboratorItem {
  id: string;
  institutionalCode: string;
  name: string;
  email: string;
  role: 'EDITOR' | 'COMMENTER' | 'VIEWER';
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
  viewerCodes?: string[];
  canAnyoneEdit: boolean;
  canAnyoneComment: boolean;
  collaborators: CollaboratorItem[];
  pendingRequestsCount: number;
}

export interface CollaboratorPermissionItem {
  code: string;
  role: 1 | 2 | 3;
}

export interface UpdateRuleSetSharingInput {
  collaborators?: CollaboratorPermissionItem[];
  editorCodes?: string[];
  commenterCodes?: string[];
  viewerCodes?: string[];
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
