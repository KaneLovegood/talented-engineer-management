'use client';

import { Check, CircleHelp, Link2, LoaderCircle, Settings, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
import { searchShareUsers } from '@/features/scoring/api/scoring-sharing.api';
import {
  useReviewAccessRequest,
  useRuleSetAccessRequests,
  useRuleSetSharing,
  useUpdateRuleSetSharing,
} from '@/features/scoring/hooks/scoring-sharing.queries';
import type {
  CollaboratorItem,
  ShareUserSearchItem,
} from '@/features/scoring/types/scoring-sharing.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import { ScoringRuleSetShareAddView } from './scoring-rule-set-share-add-view';
import { ScoringRuleSetShareEmailView } from './scoring-rule-set-share-email-view';
import { ScoringRuleSetShareHelpModal } from './scoring-rule-set-share-help-modal';
import {
  ShareCollaboratorsList,
  ShareGeneralAccessSection,
  SharePendingRequestsList,
} from './scoring-rule-set-share-sections';
import { ScoringRuleSetShareSettingsView } from './scoring-rule-set-share-settings-view';

export interface ScoringRuleSetShareModalProps {
  ruleSetId: string;
  isOpen: boolean;
  onClose: () => void;
  canManageSharing: boolean;
}

export function ScoringRuleSetShareModal({
  ruleSetId,
  isOpen,
  onClose,
  canManageSharing,
}: ScoringRuleSetShareModalProps) {
  const { data: sharing, isLoading } = useRuleSetSharing(ruleSetId, isOpen);
  const { data: pendingRequests = [] } = useRuleSetAccessRequests(
    ruleSetId,
    isOpen && canManageSharing,
  );
  const updateSharingMutation = useUpdateRuleSetSharing(ruleSetId);
  const reviewRequestMutation = useReviewAccessRequest(ruleSetId);

  // Sub-view and Help modal states
  const [currentView, setCurrentView] = useState<'MAIN' | 'SETTINGS' | 'EMAIL' | 'ADD'>('MAIN');
  const [pendingUsersForAdd, setPendingUsersForAdd] = useState<ShareUserSearchItem[]>([]);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [allowEditorsToShare, setAllowEditorsToShare] = useState(true);

  // Local state for permissions
  const [editorCodes, setEditorCodes] = useState<string[]>([]);
  const [commenterCodes, setCommenterCodes] = useState<string[]>([]);
  const [viewerCodes, setViewerCodes] = useState<string[]>([]);
  const [generalAccessType, setGeneralAccessType] = useState<'RESTRICTED' | 'ANYONE_WITH_LINK'>(
    'RESTRICTED',
  );
  const [generalRole, setGeneralRole] = useState<'EDITOR' | 'COMMENTER' | 'VIEWER'>('EDITOR');
  const [collaborators, setCollaborators] = useState<CollaboratorItem[]>([]);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ShareUserSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchAnchorRef = useRef<HTMLDivElement>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Reset view when dialog opens/closes
  useEffect(() => {
    if (isOpen) {
      setCurrentView('MAIN');
      setPendingUsersForAdd([]);
      setIsHelpOpen(false);
    }
  }, [isOpen]);

  // Sync state from server
  useEffect(() => {
    if (sharing) {
      setEditorCodes(sharing.editorCodes || []);
      setCommenterCodes(sharing.commenterCodes || []);
      setViewerCodes(sharing.viewerCodes || []);
      setCollaborators(sharing.collaborators || []);

      if (sharing.canAnyoneEdit) {
        setGeneralAccessType('ANYONE_WITH_LINK');
        setGeneralRole('EDITOR');
      } else if (sharing.canAnyoneComment) {
        setGeneralAccessType('ANYONE_WITH_LINK');
        setGeneralRole('COMMENTER');
      } else {
        setGeneralAccessType('RESTRICTED');
        setGeneralRole('VIEWER');
      }
    }
  }, [sharing]);

  // Debounced search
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
        setSearchResults(res.items || []);
        setIsDropdownOpen(true);
      } catch (err) {
        console.error('Failed to search users for sharing:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const handleSelectUser = (user: ShareUserSearchItem) => {
    setPendingUsersForAdd([user]);
    setSearchQuery('');
    setSearchResults([]);
    setIsDropdownOpen(false);
    setCurrentView('ADD');
  };

  const handleAddCollaborators = async (
    users: ShareUserSearchItem[],
    role: 'VIEWER' | 'COMMENTER' | 'EDITOR',
    message?: string,
    notify = true,
  ) => {
    const codes = users
      .map((u) => u.institutionalCode?.trim())
      .filter((c): c is string => Boolean(c));
    if (codes.length === 0) {
      return;
    }

    const nextEditor =
      role === 'EDITOR'
        ? Array.from(new Set([...editorCodes, ...codes]))
        : editorCodes.filter((c) => !codes.includes(c));
    const nextCommenter =
      role === 'COMMENTER'
        ? Array.from(new Set([...commenterCodes, ...codes]))
        : commenterCodes.filter((c) => !codes.includes(c));
    const nextViewer =
      role === 'VIEWER'
        ? Array.from(new Set([...viewerCodes, ...codes]))
        : viewerCodes.filter((c) => !codes.includes(c));

    setEditorCodes(nextEditor);
    setCommenterCodes(nextCommenter);
    setViewerCodes(nextViewer);

    setCollaborators((prev) => {
      const codeSet = new Set(codes);
      const remaining = prev.filter((c) => !codeSet.has(c.institutionalCode));
      const newlyAdded: CollaboratorItem[] = users.map((u) => ({
        id: u.id,
        institutionalCode: u.institutionalCode,
        name: u.name,
        email: u.email,
        role,
      }));
      return [...remaining, ...newlyAdded];
    });

    try {
      const canAnyoneEdit = generalAccessType === 'ANYONE_WITH_LINK' && generalRole === 'EDITOR';
      const canAnyoneComment =
        generalAccessType === 'ANYONE_WITH_LINK' &&
        (generalRole === 'EDITOR' || generalRole === 'COMMENTER');

      await updateSharingMutation.mutateAsync({
        editorCodes: nextEditor,
        commenterCodes: nextCommenter,
        viewerCodes: nextViewer,
        canAnyoneEdit,
        canAnyoneComment,
        notify,
        message: message?.trim() || undefined,
        notifiedCodes: codes,
      });

      notification.success(
        notify
          ? `Đã chia sẻ quyền truy cập và gửi thông báo tới ${users.length} người.`
          : `Đã thêm ${users.length} người vào danh sách chia sẻ.`,
      );
    } catch (err) {
      notification.error(getApiErrorMessage(err));
    } finally {
      setPendingUsersForAdd([]);
      setCurrentView('MAIN');
    }
  };

  const handleRoleChange = (code: string, role: 'EDITOR' | 'COMMENTER' | 'VIEWER' | 'REMOVE') => {
    setEditorCodes((prev) =>
      role === 'EDITOR' ? Array.from(new Set([...prev, code])) : prev.filter((c) => c !== code),
    );
    setCommenterCodes((prev) =>
      role === 'COMMENTER' ? Array.from(new Set([...prev, code])) : prev.filter((c) => c !== code),
    );
    setViewerCodes((prev) =>
      role === 'VIEWER' ? Array.from(new Set([...prev, code])) : prev.filter((c) => c !== code),
    );
    setCollaborators((prev) =>
      role === 'REMOVE'
        ? prev.filter((c) => c.institutionalCode !== code)
        : prev.map((c) => (c.institutionalCode === code ? { ...c, role } : c)),
    );
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = `${window.location.origin}/dashboard/scoring?id=${ruleSetId}`;
      await navigator.clipboard.writeText(shareUrl);
      setIsCopied(true);
      notification.success('Đã sao chép đường liên kết vào clipboard.');
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      notification.error('Không thể sao chép liên kết vào clipboard.');
    }
  };

  const handleSaveAndClose = async () => {
    if (!canManageSharing) {
      onClose();
      return;
    }

    const canAnyoneEdit = generalAccessType === 'ANYONE_WITH_LINK' && generalRole === 'EDITOR';
    const canAnyoneComment =
      generalAccessType === 'ANYONE_WITH_LINK' &&
      (generalRole === 'EDITOR' || generalRole === 'COMMENTER');

    setIsSaving(true);
    try {
      await updateSharingMutation.mutateAsync({
        editorCodes,
        commenterCodes,
        viewerCodes,
        canAnyoneEdit,
        canAnyoneComment,
      });
      notification.success('Đã lưu cấu hình chia sẻ thành công.');
      onClose();
    } catch (err) {
      notification.error(getApiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleReviewRequest = async (requestId: string, action: 'APPROVE' | 'REJECT') => {
    try {
      const res = await reviewRequestMutation.mutateAsync({ requestId, input: { action } });
      notification.success(
        res?.message ||
          (action === 'APPROVE'
            ? 'Đã phê duyệt yêu cầu và gửi email kèm thông báo hệ thống tới người được cấp quyền.'
            : 'Đã từ chối yêu cầu.'),
      );
    } catch (err) {
      notification.error(getApiErrorMessage(err));
    }
  };

  const pendingRequestsList = pendingRequests.filter((r) => r.status === 'PENDING');
  const ruleSetName = sharing?.ruleSetName || 'Bộ tiêu chí';

  return createPortal(
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        onMouseDown={(event) => event.target === event.currentTarget && !isSaving && onClose()}
        className="backdrop-blur-2xs fixed inset-0 z-[120] grid place-items-center overflow-y-auto bg-black/45 p-4"
      >
        <section className="my-8 w-full max-w-[500px] rounded-3xl bg-white p-6 shadow-2xl transition-all">
          {currentView === 'SETTINGS' ? (
            <ScoringRuleSetShareSettingsView
              ruleSetName={ruleSetName}
              allowEditorsToShare={allowEditorsToShare}
              onAllowEditorsToShareChange={setAllowEditorsToShare}
              onBack={() => setCurrentView('MAIN')}
            />
          ) : currentView === 'EMAIL' ? (
            <ScoringRuleSetShareEmailView
              ruleSetName={ruleSetName}
              collaborators={collaborators}
              ownerEmail={sharing?.owner?.email}
              onBack={() => setCurrentView('MAIN')}
            />
          ) : currentView === 'ADD' ? (
            <ScoringRuleSetShareAddView
              ruleSetName={ruleSetName}
              initialUsers={pendingUsersForAdd}
              onAdd={handleAddCollaborators}
              onBack={() => {
                setPendingUsersForAdd([]);
                setCurrentView('MAIN');
              }}
              onCopyLink={handleCopyLink}
              isCopied={isCopied}
              onOpenHelp={() => setIsHelpOpen(true)}
              onOpenSettings={() => setCurrentView('SETTINGS')}
            />
          ) : (
            <>
              {/* Header (Google Drive style) */}
              <div className="flex items-start justify-between">
                <div className="min-w-0 flex-1 pr-4">
                  <h2
                    id="share-modal-title"
                    className="text-[22px] leading-tight font-normal text-slate-900"
                  >
                    Chia sẻ
                  </h2>
                  <p className="mt-1 text-sm leading-snug font-normal break-words text-slate-700">
                    &quot;{ruleSetName}&quot;
                  </p>
                </div>
                <div className="flex items-center gap-1 text-slate-600">
                  <button
                    type="button"
                    onClick={() => setIsHelpOpen(true)}
                    title="Trợ giúp"
                    aria-label="Trợ giúp"
                    className="grid size-8 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
                  >
                    <CircleHelp className="size-5" />
                  </button>
                  {canManageSharing ? (
                    <button
                      type="button"
                      onClick={() => setCurrentView('SETTINGS')}
                      title="Cài đặt chia sẻ"
                      aria-label="Cài đặt chia sẻ"
                      className="grid size-8 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100"
                    >
                      <Settings className="size-5" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={onClose}
                    title="Đóng"
                    aria-label="Đóng"
                    className="grid size-8 place-items-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <LoaderCircle className="size-8 animate-spin text-blue-600" />
                </div>
              ) : (
                <div className="mt-5 space-y-6">
                  {/* Material Outlined Input: Thêm người */}
                  {canManageSharing ? (
                    <div ref={searchAnchorRef} className="relative">
                      <div className="group relative rounded-lg border border-slate-300 px-3.5 py-3 transition-colors focus-within:border-2 focus-within:border-blue-600">
                        <label className="pointer-events-none absolute -top-2 left-3 bg-white px-1 text-xs text-slate-500 transition-colors group-focus-within:font-medium group-focus-within:text-blue-600">
                          Thêm người
                        </label>
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Thêm người bằng email, tên hoặc mã định danh..."
                          className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                        />
                        {isSearching && (
                          <LoaderCircle className="absolute top-3.5 right-3 size-4 animate-spin text-slate-400" />
                        )}
                      </div>

                      {/* Autocomplete Dropdown - NO ROLES DISPLAYED */}
                      <AnchoredFloatingPortal
                        open={isDropdownOpen && searchResults.length > 0}
                        anchorRef={searchAnchorRef}
                        onDismiss={() => setIsDropdownOpen(false)}
                        matchAnchorWidth
                        maxHeight={224}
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
                                <div className="truncate text-xs font-semibold text-slate-900">
                                  {u.name}
                                </div>
                                <div className="truncate text-[11px] text-slate-500">
                                  {u.email || u.institutionalCode}
                                </div>
                              </div>
                            </div>
                          </button>
                        ))}
                      </AnchoredFloatingPortal>
                    </div>
                  ) : null}

                  {/* Pending Requests Banner (if any) */}
                  <SharePendingRequestsList
                    requests={pendingRequestsList}
                    canManageSharing={canManageSharing}
                    isReviewing={reviewRequestMutation.isPending}
                    onReview={handleReviewRequest}
                  />

                  {/* Access List Section */}
                  <ShareCollaboratorsList
                    owner={sharing?.owner}
                    collaborators={collaborators}
                    canManageSharing={canManageSharing}
                    onRoleChange={handleRoleChange}
                    onCopyLink={handleCopyLink}
                    onOpenEmailView={() => setCurrentView('EMAIL')}
                  />

                  {/* General Access Section */}
                  <ShareGeneralAccessSection
                    generalAccessType={generalAccessType}
                    generalRole={generalRole}
                    canManageSharing={canManageSharing}
                    onGeneralAccessTypeChange={setGeneralAccessType}
                    onGeneralRoleChange={setGeneralRole}
                  />
                </div>
              )}

              {/* Footer (Google Drive: Pill button left, Blue Xong button right) */}
              <div className="mt-8 flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50/60"
                >
                  {isCopied ? (
                    <Check className="size-4 text-emerald-600" />
                  ) : (
                    <Link2 className="size-4" />
                  )}
                  <span>{isCopied ? 'Đã sao chép đường liên kết' : 'Sao chép đường liên kết'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAndClose}
                  disabled={isSaving}
                  className="inline-flex items-center justify-center rounded-full bg-blue-600 px-7 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSaving ? <LoaderCircle className="mr-1.5 size-4 animate-spin" /> : null}
                  Xong
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Help Modal */}
      <ScoringRuleSetShareHelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </>,
    document.body,
  );
}
