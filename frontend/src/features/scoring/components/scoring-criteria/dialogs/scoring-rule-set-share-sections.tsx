'use client';

import { Copy, Globe, Lock, Mail } from 'lucide-react';
import React from 'react';

import type {
  CollaboratorItem,
  RuleSetAccessRequest,
  RuleSetSharingInfo,
} from '@/features/scoring/types/scoring-sharing.types';

import { DriveDropdown, type DropdownOption } from './scoring-rule-set-share-dropdown';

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
  onRoleChange: (code: string, role: 'EDITOR' | 'COMMENTER' | 'VIEWER' | 'REMOVE') => void;
  onCopyLink: () => void;
  onOpenEmailView?: () => void;
}) {
  const collaboratorRoleOptions: Array<
    DropdownOption<'VIEWER' | 'COMMENTER' | 'EDITOR' | 'REMOVE'>
  > = [
    { value: 'VIEWER', label: 'Người xem' },
    { value: 'COMMENTER', label: 'Người nhận xét' },
    { value: 'EDITOR', label: 'Người chỉnh sửa' },
    { value: 'REMOVE', label: 'Xóa quyền truy cập', isDestructive: true },
  ];

  const totalCount = (owner ? 1 : 0) + collaborators.length;
  const isScrollable = totalCount >= 4;

  return (
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-800">Những người có quyền truy cập</h3>
        <div className="flex items-center gap-1.5 text-slate-600">
          <button
            type="button"
            onClick={onCopyLink}
            title="Sao chép đường liên kết"
            aria-label="Sao chép đường liên kết"
            className="grid size-7 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Copy className="size-4" />
          </button>
          <button
            type="button"
            onClick={onOpenEmailView}
            title="Gửi email cho những người có tên trong tệp này"
            aria-label="Gửi email"
            className="grid size-7 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Mail className="size-4" />
          </button>
        </div>
      </div>

      <div
        className={`mt-3 space-y-2.5 ${isScrollable ? 'max-h-[188px] overflow-y-auto pr-1.5' : ''}`}
      >
        {/* Owner Row */}
        {owner ? (
          <div className="flex items-center justify-between py-0.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                {owner.name?.charAt(0)?.toUpperCase() || 'K'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-900">
                  {owner.name} <span className="font-normal text-slate-500">(Chủ sở hữu)</span>
                </div>
                <div className="truncate text-xs text-slate-500">
                  {owner.email && owner.institutionalCode
                    ? `${owner.email} (${owner.institutionalCode})`
                    : owner.email || owner.institutionalCode}
                </div>
              </div>
            </div>
            <span className="ml-3 shrink-0 text-xs font-normal text-slate-400">Chủ sở hữu</span>
          </div>
        ) : null}

        {/* Collaborators List */}
        {collaborators.map((c) => (
          <div key={c.institutionalCode} className="flex items-center justify-between py-0.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-400 text-sm font-semibold text-white">
                {c.name?.charAt(0)?.toUpperCase() || c.email?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-slate-900">{c.name}</div>
                <div className="truncate text-xs text-slate-500">
                  {c.email && c.institutionalCode
                    ? `${c.email} (${c.institutionalCode})`
                    : c.email || c.institutionalCode}
                </div>
              </div>
            </div>

            <div className="ml-3 shrink-0">
              {canManageSharing ? (
                <DriveDropdown
                  value={c.role}
                  options={collaboratorRoleOptions}
                  onChange={(val) => onRoleChange(c.institutionalCode, val)}
                  align="right"
                  triggerSize="sm"
                  ariaLabel={`Quyền của ${c.name}`}
                />
              ) : (
                <span className="text-xs font-medium text-slate-600">
                  {c.role === 'EDITOR'
                    ? 'Người chỉnh sửa'
                    : c.role === 'COMMENTER'
                      ? 'Người nhận xét'
                      : 'Người xem'}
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
  generalAccessType,
  generalRole,
  canManageSharing,
  onGeneralAccessTypeChange,
  onGeneralRoleChange,
}: {
  generalAccessType: 'RESTRICTED' | 'ANYONE_WITH_LINK';
  generalRole: 'EDITOR' | 'COMMENTER' | 'VIEWER';
  canManageSharing: boolean;
  onGeneralAccessTypeChange: (val: 'RESTRICTED' | 'ANYONE_WITH_LINK') => void;
  onGeneralRoleChange: (role: 'EDITOR' | 'COMMENTER' | 'VIEWER') => void;
}) {
  const isAnyoneWithLink = generalAccessType === 'ANYONE_WITH_LINK';

  const accessTypeOptions: Array<DropdownOption<'RESTRICTED' | 'ANYONE_WITH_LINK'>> = [
    { value: 'RESTRICTED', label: 'Hạn chế' },
    { value: 'ANYONE_WITH_LINK', label: 'Bất kỳ ai có đường liên kết' },
  ];

  const generalRoleOptions: Array<DropdownOption<'VIEWER' | 'COMMENTER' | 'EDITOR'>> = [
    { value: 'VIEWER', label: 'Người xem' },
    { value: 'COMMENTER', label: 'Người nhận xét' },
    { value: 'EDITOR', label: 'Người chỉnh sửa' },
  ];

  let description = 'Chỉ những người được thêm mới có thể mở bằng đường liên kết này';
  if (isAnyoneWithLink) {
    if (generalRole === 'EDITOR') {
      description =
        'Bất kỳ cán bộ, giảng viên nào có kết nối Internet và có đường liên kết này đều có thể chỉnh sửa';
    } else if (generalRole === 'COMMENTER') {
      description =
        'Bất kỳ cán bộ, giảng viên nào có kết nối Internet và có đường liên kết này đều có thể bình luận';
    } else {
      description =
        'Bất kỳ cán bộ, giảng viên nào có kết nối Internet và có đường liên kết này đều có thể xem';
    }
  }

  return (
    <div>
      <h3 className="text-sm font-medium text-slate-800">Quyền truy cập chung</h3>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          {/* Globe / Lock Icon */}
          {isAnyoneWithLink ? (
            <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800">
              <Globe className="size-5" />
            </div>
          ) : (
            <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-slate-200 text-slate-600">
              <Lock className="size-5" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <DriveDropdown
              value={generalAccessType}
              options={accessTypeOptions}
              onChange={onGeneralAccessTypeChange}
              disabled={!canManageSharing}
              align="left"
              triggerSize="base"
              ariaLabel="Cấu hình quyền truy cập chung"
            />
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>
          </div>
        </div>

        {/* Role Selector (visible when Anyone with Link) */}
        {isAnyoneWithLink ? (
          <div className="shrink-0 pt-0.5">
            {canManageSharing ? (
              <DriveDropdown
                value={generalRole}
                options={generalRoleOptions}
                onChange={onGeneralRoleChange}
                align="right"
                triggerSize="sm"
                ariaLabel="Vai trò cho người có liên kết"
              />
            ) : (
              <span className="text-xs font-medium text-slate-700">
                {generalRole === 'EDITOR'
                  ? 'Người chỉnh sửa'
                  : generalRole === 'COMMENTER'
                    ? 'Người nhận xét'
                    : 'Người xem'}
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
    <div>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-800">Yêu cầu quyền truy cập</h3>
        {requests.length > 1 && (
          <span className="text-xs font-normal text-slate-500">{requests.length} yêu cầu</span>
        )}
      </div>

      <div
        className={`mt-3 space-y-3 ${isScrollable ? 'max-h-[200px] overflow-y-auto pr-1.5' : ''}`}
      >
        {requests.map((req) => (
          <div key={req._id} className="py-0.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-600 text-sm font-semibold text-white">
                  {req.requesterName?.charAt(0)?.toUpperCase() ||
                    req.requesterEmail?.charAt(0)?.toUpperCase() ||
                    'U'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="truncate text-sm font-medium text-slate-900"
                      title={req.requesterName}
                    >
                      {req.requesterName}
                    </span>
                    <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      {req.requestType === 'EDIT' ? 'Người chỉnh sửa' : 'Người nhận xét'}
                    </span>
                  </div>
                  <div className="truncate text-xs text-slate-500" title={req.requesterEmail}>
                    {req.requesterEmail}
                    {req.requesterCode && req.requesterCode !== req.requesterEmail ? (
                      <span className="font-mono text-slate-400"> ({req.requesterCode})</span>
                    ) : null}
                  </div>
                </div>
              </div>

              {canManageSharing && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onReview(req._id, 'REJECT')}
                    disabled={isReviewing}
                    className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200 disabled:pointer-events-none disabled:opacity-50"
                  >
                    Từ chối
                  </button>
                  <button
                    type="button"
                    onClick={() => onReview(req._id, 'APPROVE')}
                    disabled={isReviewing}
                    className="cursor-pointer rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-blue-700 active:bg-blue-800 disabled:pointer-events-none disabled:opacity-50"
                  >
                    Chấp thuận
                  </button>
                </div>
              )}
            </div>

            {req.note ? (
              <div className="mt-1 ml-12 text-xs text-slate-600 italic">
                Lời nhắn: &ldquo;{req.note}&rdquo;
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
