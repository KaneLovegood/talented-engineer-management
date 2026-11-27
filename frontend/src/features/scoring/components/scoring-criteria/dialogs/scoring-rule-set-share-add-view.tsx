'use client';

import { ArrowLeft, Check, CircleHelp, Link2, LoaderCircle, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import type {
  CollaboratorRole,
  ShareUserSearchItem,
} from '@/features/scoring/types/scoring-sharing.types';

import { DriveDropdown, type DropdownOption } from './scoring-rule-set-share-dropdown';
import { ShareUserSearchPortal } from './scoring-rule-set-share-sections';
import { useDebouncedShareUserSearch } from './use-rule-set-share-modal';

const ROLE_OPTIONS: Array<DropdownOption<CollaboratorRole>> = [
  { value: 'COMMENTER', label: 'Người bình luận' },
  { value: 'EDITOR', label: 'Người chỉnh sửa' },
];

export interface ScoringRuleSetShareAddViewProps {
  ruleSetName: string;
  scopeBadgeLabel?: string;
  initialUsers: ShareUserSearchItem[];
  ownerId?: string;
  ownerCode?: string;
  existingCollaboratorCodes?: string[];
  isSubmitting?: boolean;
  onDropdownOpenChange?: (open: boolean) => void;
  onAdd: (
    users: ShareUserSearchItem[],
    role: CollaboratorRole,
    message?: string,
    notify?: boolean,
  ) => void;
  onBack: () => void;
  onCopyLink: () => void;
  isCopied: boolean;
  onOpenHelp: () => void;
}

export function ScoringRuleSetShareAddView({
  ruleSetName,
  scopeBadgeLabel,
  initialUsers,
  ownerId,
  ownerCode,
  existingCollaboratorCodes = [],
  isSubmitting = false,
  onDropdownOpenChange,
  onAdd,
  onBack,
  onCopyLink,
  isCopied,
  onOpenHelp,
}: ScoringRuleSetShareAddViewProps) {
  const [selectedUsers, setSelectedUsers] = useState<ShareUserSearchItem[]>(initialUsers);
  const [role, setRole] = useState<CollaboratorRole>('COMMENTER');
  const [notify, setNotify] = useState(true);
  const [message, setMessage] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const search = useDebouncedShareUserSearch({
    enabled: true,
    delayMs: 250,
    excludedIds: [...selectedUsers.map((u) => u.id), ...(ownerId ? [ownerId] : [])],
    excludedCodes: [
      ...selectedUsers.map((u) => u.institutionalCode),
      ...(ownerCode ? [ownerCode] : []),
      ...existingCollaboratorCodes,
    ],
  });

  useEffect(() => {
    if (initialUsers.length > 0) {
      setSelectedUsers(initialUsers);
    }
  }, [initialUsers]);

  useEffect(() => {
    onDropdownOpenChange?.(search.isDropdownOpen);
  }, [search.isDropdownOpen, onDropdownOpenChange]);

  useEffect(() => () => { onDropdownOpenChange?.(false); }, [onDropdownOpenChange]);

  const handleSelectUser = (user: ShareUserSearchItem) => {
    setSelectedUsers((prev) => [...prev, user]);
    search.resetSearch();
    inputRef.current?.focus();
  };

  const handleRemoveUser = (userId: string) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  const handleSubmit = () => {
    if (selectedUsers.length === 0) {
      onBack();
      return;
    }
    onAdd(selectedUsers, role, message, notify);
  };

  return (
    <div className="animate-in fade-in-50 duration-150">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <button
            type="button"
            onClick={onBack}
            disabled={isSubmitting}
            title="Quay lại"
            aria-label="Quay lại"
            className="text-fg-muted hover:bg-surface-2 hover:text-fg mt-0.5 grid size-9 shrink-0 place-items-center rounded-full transition-colors disabled:opacity-50"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="font-heading text-fg text-[22px] leading-tight font-normal">
              Chia sẻ
            </h2>
            <p className="text-fg-muted mt-1 text-sm leading-snug font-normal break-words">
              &quot;{ruleSetName}&quot;
            </p>
            {scopeBadgeLabel ? (
              <span className="border-accent/30 bg-accent-soft text-accent mt-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium">
                Phạm vi hiển thị: {scopeBadgeLabel}
              </span>
            ) : null}
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenHelp}
          title="Trợ giúp"
          aria-label="Trợ giúp"
          className="text-fg-muted hover:bg-surface-2 hover:text-fg grid size-8 shrink-0 place-items-center rounded-full transition-colors"
        >
          <CircleHelp className="size-5" />
        </button>
      </div>

      <div className="mt-6 space-y-4">
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-start">
          <div
            ref={search.searchAnchorRef}
            className="group border-line-strong focus-within:border-accent relative flex-1 rounded-lg border px-3 py-2 pt-2.5 transition-colors focus-within:border-2"
          >
            <label
              htmlFor="share-add-search-input"
              className="bg-surface text-fg-muted group-focus-within:text-accent pointer-events-none absolute -top-2.5 left-3 max-w-[calc(100%-24px)] truncate px-1 text-xs font-medium whitespace-nowrap transition-colors"
            >
              Thêm người
            </label>

            <div className="flex min-h-[32px] flex-wrap items-center gap-1.5">
              {selectedUsers.map((u) => (
                <span
                  key={u.id}
                  className="border-line bg-surface-2 text-fg inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-1.5 pl-1 text-xs shadow-2xs"
                >
                  <span className="bg-accent text-accent-on grid size-5 place-items-center rounded-full text-[10px] font-semibold">
                    {u.name?.charAt(0)?.toUpperCase() || 'U'}
                  </span>
                  <span className="max-w-[170px] truncate">{u.email || u.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveUser(u.id)}
                    title={`Xóa ${u.name}`}
                    aria-label={`Xóa ${u.name}`}
                    className="text-fg-subtle hover:bg-surface-3 hover:text-fg grid size-4 place-items-center rounded-full transition-colors"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}

              <input
                ref={inputRef}
                id="share-add-search-input"
                type="text"
                value={search.searchQuery}
                onChange={(e) => search.setSearchQuery(e.target.value)}
                placeholder={
                  selectedUsers.length === 0
                    ? 'Thêm Chủ nhiệm ngành / Người phụ trách...'
                    : ''
                }
                className="text-fg placeholder:text-fg-subtle min-w-[120px] flex-1 bg-transparent text-xs outline-none"
              />
              {search.isSearching && (
                <LoaderCircle className="text-fg-subtle size-3.5 shrink-0 animate-spin" />
              )}
            </div>

            <ShareUserSearchPortal
              open={search.isDropdownOpen}
              anchorRef={search.searchAnchorRef}
              onDismiss={() => search.setIsDropdownOpen(false)}
              users={search.searchResults}
              onSelect={handleSelectUser}
              maxHeight={216}
            />
          </div>

          <div className="shrink-0 sm:pt-0.5">
            <div className="border-line-strong bg-surface flex h-[46px] items-center justify-between rounded-lg border px-2">
              <DriveDropdown
                value={role}
                options={ROLE_OPTIONS}
                onChange={setRole}
                align="right"
                triggerSize="base"
                ariaLabel="Chọn quyền cho người dùng"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            id="share-add-notify-checkbox"
            type="button"
            role="checkbox"
            aria-checked={notify}
            onClick={() => setNotify((prev) => !prev)}
            className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
              notify
                ? 'bg-accent text-accent-on'
                : 'border-line-strong bg-surface hover:border-fg-muted border-2'
            }`}
          >
            {notify && <Check className="size-3 stroke-[3]" />}
          </button>
          <label
            htmlFor="share-add-notify-checkbox"
            className="text-fg cursor-pointer text-sm select-none"
          >
            Thông báo cho những người này
          </label>
        </div>

        {notify && (
          <div className="group border-line-strong focus-within:border-accent relative rounded-lg border p-3 transition-colors focus-within:border-2">
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Lời nhắn"
              className="text-fg placeholder:text-fg-subtle w-full resize-none bg-transparent text-sm outline-none"
            />
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onCopyLink}
          className="text-fg-muted hover:bg-surface-2 hover:text-fg grid size-9 place-items-center rounded-full transition-colors"
          title="Sao chép đường liên kết"
          aria-label="Sao chép đường liên kết"
        >
          {isCopied ? <Check className="text-ok size-5" /> : <Link2 className="size-5" />}
        </button>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="drive-ghost"
            shape="pill"
            size="pill"
            onClick={onBack}
            disabled={isSubmitting}
          >
            Huỷ
          </Button>
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? <LoaderCircle className="size-4 animate-spin" /> : null}
            {notify ? 'Gửi' : 'Chia sẻ'}
          </Button>
        </div>
      </div>
    </div>
  );
}
