'use client';

import { Copy, Lock, Mail, Users } from 'lucide-react';
import React, { type RefObject } from 'react';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
import { Button } from '@/components/ui/button';
import type {
  CollaboratorItem,
  CollaboratorRole,
  RuleSetAccessRequest,
  RuleSetSharingInfo,
  ScopeGeneralAccessMode,
  ShareUserSearchItem,
} from '@/features/scoring/types/scoring-sharing.types';

import { DriveDropdown, type DropdownOption } from './scoring-rule-set-share-dropdown';
import { shareRoleDisplayLabel } from './use-rule-set-share-modal';

const COLLABORATOR_ROLE_OPTIONS: Array<DropdownOption<CollaboratorRole | 'REMOVE'>> = [
  { value: 'COMMENTER', label: 'Người bình luận' },
  { value: 'EDITOR', label: 'Người chỉnh sửa' },
  { value: 'REMOVE', label: 'Xóa quyền', isDestructive: true },
];

const ACCESS_MODE_OPTIONS: Array<DropdownOption<ScopeGeneralAccessMode>> = [
  { value: 'RESTRICTED', label: 'Chỉ người được thêm' },
  { value: 'IN_SCOPE', label: 'Tất cả mọi người trong phạm vi' },
];

const GENERAL_ROLE_OPTIONS: Array<DropdownOption<CollaboratorRole>> = [
  { value: 'COMMENTER', label: 'Bình luận' },
  { value: 'EDITOR', label: 'Chỉnh sửa' },
];

export function ShareUserSearchPortal({
  open,
  anchorRef,
  onDismiss,
  users,
  onSelect,
  maxHeight = 224,
}: {
  open: boolean;
  anchorRef: RefObject<HTMLDivElement | null>;
  onDismiss: () => void;
  users: ShareUserSearchItem[];
  onSelect: (user: ShareUserSearchItem) => void;
  maxHeight?: number;
}) {
  return (
    <AnchoredFloatingPortal
      open={open && users.length > 0}
      anchorRef={anchorRef}
      onDismiss={onDismiss}
      matchAnchorWidth
      maxHeight={maxHeight}
      sideOffset={4}
      className="border-line bg-surface overflow-y-auto rounded-xl border p-1 shadow-xl"
    >
      {users.map((u) => {
        const roleLabel = shareRoleDisplayLabel(u.role);
        return (
          <button
            key={u.id}
            type="button"
            onClick={() => onSelect(u)}
            className="hover:bg-surface-2 flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="bg-accent text-accent-on grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold">
                {u.name?.charAt(0)?.toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-fg truncate text-xs font-semibold">{u.name}</div>
                <div className="text-fg-muted truncate text-[11px]">
                  {u.email || u.institutionalCode}
                </div>
              </div>
            </div>
            {roleLabel ? (
              <span className="bg-accent-soft text-accent shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium">
                {roleLabel}
              </span>
            ) : null}
          </button>
        );
      })}
    </AnchoredFloatingPortal>
  );
}

export function ShareCollaboratorsList({
  owner,
  collaborators,
  canManageSharing,
  onRoleChange,
  onCopyLink,
  onOpenEmailView,
}: {
  owner?: RuleSetSharingInfo['owner'];
  collaborators: CollaboratorItem[];
  canManageSharing: boolean;
  onRoleChange: (code: string, role: CollaboratorRole | 'REMOVE') => void;
  onCopyLink: () => void;
  onOpenEmailView?: () => void;
}) {
  const isScrollable = (owner ? 1 : 0) + collaborators.length >= 4;
  const iconBtnCls =
    'text-fg-muted hover:bg-surface-2 hover:text-fg grid size-8 place-items-center rounded-full transition-colors';

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-fg text-sm font-medium">Những người có quyền tương tác</h3>
        <div className="text-fg-muted flex items-center gap-1">
          <button
            type="button"
            onClick={onCopyLink}
            title="Sao chép đường liên kết"
            aria-label="Sao chép đường liên kết"
            className={iconBtnCls}
          >
            <Copy className="size-4" />
          </button>
          <button
            type="button"
            onClick={onOpenEmailView}
            title="Gửi email cho những người có tên trong tệp này"
            aria-label="Gửi email"
            className={iconBtnCls}
          >
            <Mail className="size-4" />
          </button>
        </div>
      </div>

      <div
        className={`mt-3 space-y-2.5 ${isScrollable ? 'max-h-[188px] overflow-y-auto pr-1.5' : ''}`}
      >
        {owner ? (
          <div className="flex items-center justify-between gap-3 py-0.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="bg-accent text-accent-on grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
                {owner.name?.charAt(0)?.toUpperCase() || 'K'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-fg truncate text-sm font-medium">
                  {owner.name} <span className="text-fg-muted font-normal">(Chủ sở hữu)</span>
                </div>
                <div className="text-fg-muted truncate text-xs">
                  {owner.email && owner.institutionalCode
                    ? `${owner.email} (${owner.institutionalCode})`
                    : owner.email || owner.institutionalCode}
                </div>
              </div>
            </div>
            <span className="text-fg-subtle ml-2 shrink-0 text-xs font-normal">Chủ sở hữu</span>
          </div>
        ) : null}

        {collaborators.map((c) => (
          <div key={c.institutionalCode} className="flex items-center justify-between gap-3 py-0.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="bg-accent-soft text-accent grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
                {c.name?.charAt(0)?.toUpperCase() || c.email?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-fg truncate text-sm font-medium">{c.name}</div>
                <div className="text-fg-muted truncate text-xs">
                  {c.email && c.institutionalCode
                    ? `${c.email} (${c.institutionalCode})`
                    : c.email || c.institutionalCode}
                </div>
              </div>
            </div>

            <div className="ml-2 shrink-0">
              {canManageSharing ? (
                <DriveDropdown
                  value={c.role}
                  options={COLLABORATOR_ROLE_OPTIONS}
                  onChange={(val) => onRoleChange(c.institutionalCode, val)}
                  align="right"
                  triggerSize="sm"
                  ariaLabel={`Quyền của ${c.name}`}
                />
              ) : (
                <span className="text-fg-muted text-xs font-medium">
                  {c.role === 'EDITOR' ? 'Người chỉnh sửa' : 'Người bình luận'}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShareGeneralAccessSection({
  generalAccessMode,
  generalRole,
  scopeTargetLabel,
  canManageSharing,
  onGeneralAccessModeChange,
  onGeneralRoleChange,
}: {
  generalAccessMode: ScopeGeneralAccessMode;
  generalRole: CollaboratorRole;
  scopeTargetLabel: string;
  canManageSharing: boolean;
  onGeneralAccessModeChange: (val: ScopeGeneralAccessMode) => void;
  onGeneralRoleChange: (role: CollaboratorRole) => void;
}) {
  const isInScope = generalAccessMode === 'IN_SCOPE';
  const description = !isInScope
    ? `Phạm vi hiển thị tuân theo ${scopeTargetLabel}. Chỉ Chủ sở hữu và những người được thêm ở trên có thể bình luận hoặc chỉnh sửa.`
    : generalRole === 'EDITOR'
      ? `Tất cả Chủ nhiệm ngành và Người phụ trách thuộc ${scopeTargetLabel} có thể chỉnh sửa và bình luận. Các vai trò chỉ xem (Ban Giám hiệu, Phòng Đào tạo, Khoa) không bị ảnh hưởng.`
      : `Tất cả Chủ nhiệm ngành và Người phụ trách thuộc ${scopeTargetLabel} có thể bình luận. Các vai trò chỉ xem (Ban Giám hiệu, Phòng Đào tạo, Khoa) không bị ảnh hưởng.`;

  return (
    <div>
      <h3 className="text-fg text-sm font-medium">Quyền chung trong phạm vi</h3>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {isInScope ? (
            <div className="bg-accent-soft text-accent mt-0.5 grid size-9 shrink-0 place-items-center rounded-full">
              <Users className="size-4.5" />
            </div>
          ) : (
            <div className="bg-surface-3 text-fg-muted mt-0.5 grid size-9 shrink-0 place-items-center rounded-full">
              <Lock className="size-4.5" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <DriveDropdown
              value={generalAccessMode}
              options={ACCESS_MODE_OPTIONS}
              onChange={onGeneralAccessModeChange}
              disabled={!canManageSharing}
              align="left"
              triggerSize="base"
              ariaLabel="Cấu hình quyền chung trong phạm vi"
            />
            <p className="text-fg-muted mt-1 text-xs leading-relaxed">{description}</p>
          </div>
        </div>

        {isInScope ? (
          <div className="shrink-0 pl-12 sm:pt-0.5 sm:pl-0">
            {canManageSharing ? (
              <DriveDropdown
                value={generalRole}
                options={GENERAL_ROLE_OPTIONS}
                onChange={onGeneralRoleChange}
                align="right"
                triggerSize="sm"
                ariaLabel="Quyền tương tác chung trong phạm vi"
              />
            ) : (
              <span className="text-fg-muted text-xs font-medium">
                {generalRole === 'EDITOR' ? 'Chỉnh sửa' : 'Bình luận'}
              </span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function SharePendingRequestsList({
  requests,
  canManageSharing,
  isReviewing,
  onReview,
}: {
  requests: RuleSetAccessRequest[];
  canManageSharing: boolean;
  isReviewing: boolean;
  onReview: (requestId: string, action: 'APPROVE' | 'REJECT') => void;
}) {
  if (requests.length === 0) {
    return null;
  }
  const isScrollable = requests.length >= 3;

  return (
    <div className="border-line bg-surface-2 rounded-2xl border p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-fg text-sm font-medium">Yêu cầu quyền truy cập</h3>
        {requests.length > 1 && (
          <span className="text-fg-muted text-xs font-normal">{requests.length} yêu cầu</span>
        )}
      </div>

      <div
        className={`mt-3 space-y-3 ${isScrollable ? 'max-h-[200px] overflow-y-auto pr-1.5' : ''}`}
      >
        {requests.map((req) => (
          <div key={req._id} className="py-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:flex-nowrap">
              <div className="flex min-w-0 items-center gap-3">
                <div className="bg-accent text-accent-on grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold">
                  {req.requesterName?.charAt(0)?.toUpperCase() ||
                    req.requesterEmail?.charAt(0)?.toUpperCase() ||
                    'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="text-fg truncate text-sm font-medium"
                      title={req.requesterName}
                    >
                      {req.requesterName}
                    </span>
                    <span className="bg-accent-soft text-accent shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium">
                      {req.requestType === 'EDIT' ? 'Người chỉnh sửa' : 'Người bình luận'}
                    </span>
                  </div>
                  <div className="text-fg-muted truncate text-xs" title={req.requesterEmail}>
                    {req.requesterEmail}
                    {req.requesterCode && req.requesterCode !== req.requesterEmail ? (
                      <span className="text-fg-subtle font-mono"> ({req.requesterCode})</span>
                    ) : null}
                  </div>
                </div>
              </div>

              {canManageSharing && (
                <div className="flex shrink-0 items-center gap-1.5 pl-12 sm:pl-0">
                  <Button
                    type="button"
                    variant="drive-ghost"
                    shape="pill"
                    size="pill-sm"
                    onClick={() => onReview(req._id, 'REJECT')}
                    disabled={isReviewing}
                  >
                    Từ chối
                  </Button>
                  <Button
                    type="button"
                    variant="drive-primary"
                    shape="pill"
                    size="pill-sm"
                    onClick={() => onReview(req._id, 'APPROVE')}
                    disabled={isReviewing}
                  >
                    Chấp thuận
                  </Button>
                </div>
              )}
            </div>

            {req.note ? (
              <div className="text-fg-muted mt-1 ml-12 text-xs italic">
                Lời nhắn: &ldquo;{req.note}&rdquo;
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
