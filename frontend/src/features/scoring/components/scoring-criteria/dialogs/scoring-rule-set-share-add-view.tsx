'use client';

import { ArrowLeft, Check, CircleHelp, Link2, LoaderCircle, Settings, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
import { searchShareUsers } from '@/features/scoring/api/scoring-sharing.api';
import type { ShareUserSearchItem } from '@/features/scoring/types/scoring-sharing.types';

import { DriveDropdown, type DropdownOption } from './scoring-rule-set-share-dropdown';

export interface ScoringRuleSetShareAddViewProps {
  ruleSetName: string;
  initialUsers: ShareUserSearchItem[];
  onAdd: (
    users: ShareUserSearchItem[],
    role: 'VIEWER' | 'COMMENTER' | 'EDITOR',
    message?: string,
    notify?: boolean,
  ) => void;
  onBack: () => void;
  onCopyLink: () => void;
  isCopied: boolean;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
}

export function ScoringRuleSetShareAddView({
  ruleSetName,
  initialUsers,
  onAdd,
  onBack,
  onCopyLink,
  isCopied,
  onOpenHelp,
  onOpenSettings,
}: ScoringRuleSetShareAddViewProps) {
  const [selectedUsers, setSelectedUsers] = useState<ShareUserSearchItem[]>(initialUsers);
  const [role, setRole] = useState<'VIEWER' | 'COMMENTER' | 'EDITOR'>('EDITOR');
  const [notify, setNotify] = useState(true);
  const [message, setMessage] = useState('');

  // Search state for adding more users
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ShareUserSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchAnchorRef = useRef<HTMLDivElement>(null);

  // Sync initialUsers if changed
  useEffect(() => {
    if (initialUsers.length > 0) {
      setSelectedUsers(initialUsers);
    }
  }, [initialUsers]);

  // Debounced search for adding more people
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchShareUsers(trimmed);
        const existingIds = new Set(selectedUsers.map((u) => u.id));
        const filtered = (res.items || []).filter((u) => !existingIds.has(u.id));
        setSearchResults(filtered);
        setIsDropdownOpen(true);
      } catch (err) {
        console.error('Failed to search users:', err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedUsers]);

  const handleSelectUser = (user: ShareUserSearchItem) => {
    setSelectedUsers((prev) => [...prev, user]);
    setSearchQuery('');
    setSearchResults([]);
    setIsDropdownOpen(false);
    inputRef.current?.focus();
  };

  const handleRemoveUser = (userId: string) => {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  const roleOptions: Array<DropdownOption<'VIEWER' | 'COMMENTER' | 'EDITOR'>> = [
    { value: 'VIEWER', label: 'Người xem' },
    { value: 'COMMENTER', label: 'Người nhận xét' },
    { value: 'EDITOR', label: 'Người chỉnh sửa' },
  ];

  const handleSubmit = () => {
    if (selectedUsers.length === 0) {
      onBack();
      return;
    }
    onAdd(selectedUsers, role, message, notify);
  };

  return (
    <div className="animate-in fade-in-50 duration-150">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2 pr-2">
          <button
            type="button"
            onClick={onBack}
            title="Quay lại"
            aria-label="Quay lại"
            className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-slate-700 transition-colors hover:bg-slate-100"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 className="text-[22px] leading-tight font-normal text-slate-900">Chia sẻ</h2>
            <p className="mt-1 text-sm leading-snug font-normal break-words text-slate-700">
              &quot;{ruleSetName}&quot;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-slate-600">
          <button
            type="button"
            onClick={onOpenHelp}
            title="Trợ giúp"
            aria-label="Trợ giúp"
            className="grid size-8 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
          >
            <CircleHelp className="size-5" />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Cài đặt chia sẻ"
            aria-label="Cài đặt chia sẻ"
            className="grid size-8 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
          >
            <Settings className="size-5" />
          </button>
        </div>
      </div>

      {/* Main Add Section */}
      <div className="mt-6 space-y-4">
        {/* Outlined Container with Chips + Search Input + Role Selector */}
        <div className="flex items-start gap-2">
          {/* Outlined Field with Chips */}
          <div
            ref={searchAnchorRef}
            className="group relative flex-1 rounded-lg border border-slate-300 px-3 py-2 pt-2.5 transition-colors focus-within:border-2 focus-within:border-blue-600"
          >
            <label className="pointer-events-none absolute -top-2.5 left-3 max-w-[calc(100%-24px)] truncate bg-white px-1 text-xs font-medium whitespace-nowrap text-slate-500 transition-colors group-focus-within:text-blue-600">
              Thêm người
            </label>

            <div className="flex min-h-[32px] flex-wrap items-center gap-1.5">
              {selectedUsers.map((u) => (
                <span
                  key={u.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-50 py-0.5 pr-1.5 pl-1 text-xs text-slate-800 shadow-2xs"
                >
                  <span className="grid size-5 place-items-center rounded-full bg-blue-600 text-[10px] font-semibold text-white">
                    {u.name?.charAt(0)?.toUpperCase() || 'U'}
                  </span>
                  <span className="max-w-[170px] truncate">{u.email || u.name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveUser(u.id)}
                    title={`Xóa ${u.name}`}
                    aria-label={`Xóa ${u.name}`}
                    className="grid size-4 place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}

              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={selectedUsers.length === 0 ? 'Thêm người bằng email, tên...' : ''}
                className="min-w-[120px] flex-1 bg-transparent text-xs text-slate-800 outline-none"
              />
              {isSearching && (
                <LoaderCircle className="size-3.5 shrink-0 animate-spin text-slate-400" />
              )}
            </div>

            {/* Autocomplete Dropdown - NO ROLES DISPLAYED */}
            <AnchoredFloatingPortal
              open={isDropdownOpen && searchResults.length > 0}
              anchorRef={searchAnchorRef}
              onDismiss={() => setIsDropdownOpen(false)}
              matchAnchorWidth
              maxHeight={216}
              sideOffset={4}
              className="overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
            >
              {searchResults.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectUser(u)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      {u.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-900">{u.name}</div>
                      <div className="truncate text-[11px] text-slate-500">
                        {u.email || u.institutionalCode}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </AnchoredFloatingPortal>
          </div>

          {/* Role Dropdown */}
          <div className="shrink-0 pt-0.5">
            <div className="flex h-[46px] items-center rounded-lg border border-slate-300 px-2">
              <DriveDropdown
                value={role}
                options={roleOptions}
                onChange={setRole}
                align="right"
                triggerSize="base"
                ariaLabel="Chọn quyền cho người dùng"
              />
            </div>
          </div>
        </div>

        {/* Notify Checkbox */}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={notify}
            onClick={() => setNotify(!notify)}
            className={`grid size-4 shrink-0 place-items-center rounded-xs transition-colors ${
              notify
                ? 'bg-blue-600 text-white'
                : 'border-2 border-slate-500 bg-white hover:border-slate-700'
            }`}
          >
            {notify && <Check className="size-3 stroke-[3]" />}
          </button>
          <label
            onClick={() => setNotify(!notify)}
            className="cursor-pointer text-sm text-slate-800 select-none"
          >
            Thông báo cho những người này
          </label>
        </div>

        {/* Message Field */}
        {notify && (
          <div className="group relative rounded-lg border border-slate-300 p-3 transition-colors focus-within:border-2 focus-within:border-blue-600">
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Lời nhắn"
              className="w-full resize-none bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-500"
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-8 flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onCopyLink}
          className="grid size-9 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
          title="Sao chép đường liên kết"
          aria-label="Sao chép đường liên kết"
        >
          {isCopied ? <Check className="size-5 text-emerald-600" /> : <Link2 className="size-5" />}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full px-5 py-2 text-sm font-semibold text-blue-600 transition-colors hover:bg-blue-50/60"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="rounded-full bg-blue-600 px-7 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
          >
            {notify ? 'Gửi' : 'Chia sẻ'}
          </button>
        </div>
      </div>
    </div>
  );
}
