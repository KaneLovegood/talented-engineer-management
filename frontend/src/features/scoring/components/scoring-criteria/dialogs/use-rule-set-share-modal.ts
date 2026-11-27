'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { searchShareUsers } from '@/features/scoring/api/scoring-sharing.api';
import {
  useReviewAccessRequest,
  useRuleSetAccessRequests,
  useRuleSetSharing,
  useUpdateRuleSetSharing,
} from '@/features/scoring/hooks/scoring-sharing.queries';
import type {
  CollaboratorItem,
  CollaboratorRole,
  RuleSetSharingInfo,
  ScopeGeneralAccessMode,
  ShareUserSearchItem,
} from '@/features/scoring/types/scoring-sharing.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export type ShareModalView = 'MAIN' | 'EMAIL' | 'ADD';

export interface UseRuleSetShareModalParams {
  ruleSetId: string;
  isOpen: boolean;
  onClose: () => void;
  canManageSharing: boolean;
}

export function shareRoleDisplayLabel(role?: string): string {
  if (role === 'MAJOR_HEAD') {
    return 'Chủ nhiệm ngành';
  }
  if (role === 'KSTN_PROGRAM_COORDINATOR') {
    return 'Người phụ trách';
  }
  return '';
}

export function resolveScopeLabels(sharing?: RuleSetSharingInfo) {
  if (sharing?.publicationScope === 'SECTOR') {
    const major = sharing.majorName || sharing.majorCode;
    return {
      scopeBadgeLabel: `Cấp Ngành · ${major || 'Ngành đã chọn'}`,
      scopeTargetLabel: `ngành ${major || 'đã cấu hình'}`,
    };
  }
  if (sharing?.publicationScope === 'SCHOOL_WIDE') {
    return { scopeBadgeLabel: 'Toàn trường', scopeTargetLabel: 'toàn trường' };
  }
  const dept = sharing?.managingDepartment;
  return {
    scopeBadgeLabel: dept ? `Cấp Khoa / Viện · ${dept}` : 'Cấp Khoa / Viện',
    scopeTargetLabel: dept ? `đơn vị ${dept}` : 'khoa/viện chủ quản',
  };
}

export function useDebouncedShareUserSearch(opts: {
  enabled: boolean;
  delayMs?: number;
  excludedIds?: string[];
  excludedCodes?: string[];
}) {
  const { enabled, delayMs = 300, excludedIds = [], excludedCodes = [] } = opts;
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ShareUserSearchItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const searchAnchorRef = useRef<HTMLDivElement>(null);
  const resetSearch = useCallback(() => {
    setSearchQuery('');
    setSearchResults([]);
    setIsDropdownOpen(false);
  }, []);
  const idKey = excludedIds.filter(Boolean).join('|');
  const codeKey = excludedCodes
    .map((c) => c.trim())
    .filter(Boolean)
    .join('|');

  useEffect(() => {
    if (!enabled) {
      setIsSearching(false);
      setIsDropdownOpen(false);
      return;
    }
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearching(false);
      setIsDropdownOpen(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchShareUsers(trimmed);
        if (cancelled) {
          return;
        }
        const idSet = new Set(idKey ? idKey.split('|') : []);
        const codeSet = new Set(codeKey ? codeKey.split('|') : []);
        const filtered = (res.items || []).filter(
          (u) =>
            !idSet.has(u.id) &&
            !(u.institutionalCode?.trim() && codeSet.has(u.institutionalCode.trim())),
        );
        setSearchResults(filtered);
        setIsDropdownOpen(filtered.length > 0);
      } catch (err) {
        console.error('Failed to search users for sharing:', err);
        if (!cancelled) {
          setSearchResults([]);
          setIsDropdownOpen(false);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, enabled, delayMs, idKey, codeKey]);

  return {
    searchQuery,
    setSearchQuery,
    searchResults,
    isSearching,
    isDropdownOpen,
    setIsDropdownOpen,
    searchAnchorRef,
    resetSearch,
  };
}

export function useRuleSetShareModal({
  ruleSetId,
  isOpen,
  onClose,
  canManageSharing,
}: UseRuleSetShareModalParams) {
  const { data: sharing, isLoading } = useRuleSetSharing(ruleSetId, isOpen);
  const effectiveCanManageSharing = sharing?.currentUserPermissions
    ? sharing.currentUserPermissions.canManageSharing
    : canManageSharing;
  const { data: pendingRequests = [] } = useRuleSetAccessRequests(
    ruleSetId,
    isOpen && effectiveCanManageSharing,
  );
  const updateSharingMutation = useUpdateRuleSetSharing(ruleSetId);
  const reviewRequestMutation = useReviewAccessRequest(ruleSetId);

  const [currentView, setCurrentView] = useState<ShareModalView>('MAIN');
  const [pendingUsersForAdd, setPendingUsersForAdd] = useState<ShareUserSearchItem[]>([]);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [editorCodes, setEditorCodes] = useState<string[]>([]);
  const [commenterCodes, setCommenterCodes] = useState<string[]>([]);
  const [collaborators, setCollaborators] = useState<CollaboratorItem[]>([]);
  const [generalAccessMode, setGeneralAccessMode] = useState<ScopeGeneralAccessMode>('RESTRICTED');
  const [generalRole, setGeneralRole] = useState<CollaboratorRole>('COMMENTER');
  const [isCopied, setIsCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const childDropdownOpenRef = useRef(false);
  const setChildDropdownOpen = useCallback((open: boolean) => {
    childDropdownOpenRef.current = open;
  }, []);

  const search = useDebouncedShareUserSearch({
    enabled: isOpen && effectiveCanManageSharing && currentView === 'MAIN',
    delayMs: 300,
    excludedIds: sharing?.owner?.id ? [sharing.owner.id] : [],
    excludedCodes: [
      ...(sharing?.owner?.institutionalCode ? [sharing.owner.institutionalCode] : []),
      ...collaborators.map((c) => c.institutionalCode),
    ],
  });
  const { resetSearch, isDropdownOpen } = search;

  const keydownStateRef = useRef({ isSaving, isHelpOpen, isDropdownOpen, currentView, onClose });
  useEffect(() => {
    keydownStateRef.current = { isSaving, isHelpOpen, isDropdownOpen, currentView, onClose };
  }, [isSaving, isHelpOpen, isDropdownOpen, currentView, onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    childDropdownOpenRef.current = false;
    setCurrentView('MAIN');
    setPendingUsersForAdd([]);
    setIsHelpOpen(false);
    setIsCopied(false);
    resetSearch();
  }, [isOpen, resetSearch]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    if (!isOpen || !sharing) {
      return;
    }
    setEditorCodes(sharing.editorCodes || []);
    setCommenterCodes(sharing.commenterCodes || []);
    setCollaborators(sharing.collaborators || []);
    setGeneralAccessMode(
      sharing.canAnyoneEdit || sharing.canAnyoneComment ? 'IN_SCOPE' : 'RESTRICTED',
    );
    setGeneralRole(sharing.canAnyoneEdit ? 'EDITOR' : 'COMMENTER');
  }, [isOpen, sharing]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return;
      }
      const state = keydownStateRef.current;
      if (state.isSaving) {
        return;
      }
      if (state.isHelpOpen) {
        setIsHelpOpen(false);
        return;
      }
      if (state.isDropdownOpen || childDropdownOpenRef.current) {
        return;
      }
      if (state.currentView !== 'MAIN') {
        setPendingUsersForAdd([]);
        setCurrentView('MAIN');
        return;
      }
      state.onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const generalFlags = () => ({
    canAnyoneEdit: generalAccessMode === 'IN_SCOPE' && generalRole === 'EDITOR',
    canAnyoneComment: generalAccessMode === 'IN_SCOPE',
  });
  const handleSelectUser = (user: ShareUserSearchItem) => {
    setPendingUsersForAdd([user]);
    resetSearch();
    setCurrentView('ADD');
  };
  const handleGeneralAccessModeChange = (mode: ScopeGeneralAccessMode) => {
    if (mode === 'IN_SCOPE' && generalAccessMode === 'RESTRICTED') {
      setGeneralRole('COMMENTER');
    }
    setGeneralAccessMode(mode);
  };

  const handleAddCollaborators = async (
    users: ShareUserSearchItem[],
    role: CollaboratorRole,
    message?: string,
    notify = true,
  ) => {
    const deduped = Array.from(
      new Map(
        users
          .filter((u) => Boolean(u.institutionalCode?.trim()))
          .map((u) => [
            u.institutionalCode.trim(),
            { ...u, institutionalCode: u.institutionalCode.trim() },
          ]),
      ).values(),
    );
    const codes = deduped.map((u) => u.institutionalCode);
    if (codes.length === 0) {
      return;
    }
    const codeSet = new Set(codes);
    const cleanEd = editorCodes.filter((c) => !codeSet.has(c.trim()));
    const cleanCm = commenterCodes.filter((c) => !codeSet.has(c.trim()));
    const nextEditor = role === 'EDITOR' ? Array.from(new Set([...cleanEd, ...codes])) : cleanEd;
    const nextCommenter =
      role === 'COMMENTER' ? Array.from(new Set([...cleanCm, ...codes])) : cleanCm;
    const [prevEd, prevCm, prevCollabs] = [editorCodes, commenterCodes, collaborators];

    setEditorCodes(nextEditor);
    setCommenterCodes(nextCommenter);
    setCollaborators((prev) => [
      ...prev.filter((c) => !codeSet.has(c.institutionalCode.trim())),
      ...deduped.map((u) => ({
        id: u.id,
        institutionalCode: u.institutionalCode,
        name: u.name,
        email: u.email,
        role,
      })),
    ]);
    setIsSaving(true);
    try {
      await updateSharingMutation.mutateAsync({
        editorCodes: nextEditor,
        commenterCodes: nextCommenter,
        ...generalFlags(),
        notify,
        message: message?.trim() || undefined,
        notifiedCodes: codes,
      });
      notification.success(
        notify
          ? `Đã chia sẻ quyền truy cập và gửi thông báo tới ${deduped.length} người.`
          : `Đã thêm ${deduped.length} người vào danh sách chia sẻ.`,
      );
      setPendingUsersForAdd([]);
      setCurrentView('MAIN');
    } catch (err) {
      setEditorCodes(prevEd);
      setCommenterCodes(prevCm);
      setCollaborators(prevCollabs);
      notification.error(getApiErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRoleChange = (code: string, role: CollaboratorRole | 'REMOVE') => {
    const normalized = code.trim();
    const strip = (list: string[]) => list.filter((c) => c.trim() !== normalized);
    setEditorCodes((prev) => (role === 'EDITOR' ? [...strip(prev), normalized] : strip(prev)));
    setCommenterCodes((prev) =>
      role === 'COMMENTER' ? [...strip(prev), normalized] : strip(prev),
    );
    setCollaborators((prev) =>
      role === 'REMOVE'
        ? prev.filter((c) => c.institutionalCode.trim() !== normalized)
        : prev.map((c) => (c.institutionalCode.trim() === normalized ? { ...c, role } : c)),
    );
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/dashboard/scoring?id=${ruleSetId}`,
      );
      setIsCopied(true);
      notification.success('Đã sao chép đường liên kết vào clipboard.');
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setIsCopied(false), 2500);
    } catch {
      notification.error('Không thể sao chép liên kết vào clipboard.');
    }
  };

  const handleSaveAndClose = async () => {
    if (!effectiveCanManageSharing || !sharing || isLoading) {
      onClose();
      return;
    }
    setIsSaving(true);
    try {
      await updateSharingMutation.mutateAsync({ editorCodes, commenterCodes, ...generalFlags() });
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

  const { scopeBadgeLabel, scopeTargetLabel } = resolveScopeLabels(sharing);

  return {
    sharing,
    isLoading,
    effectiveCanManageSharing,
    scopeBadgeLabel,
    scopeTargetLabel,
    ruleSetName: sharing?.ruleSetName || 'Bộ tiêu chí',
    pendingRequestsList: pendingRequests.filter((r) => r.status === 'PENDING'),
    currentView,
    setCurrentView,
    pendingUsersForAdd,
    setPendingUsersForAdd,
    isHelpOpen,
    setIsHelpOpen,
    collaborators,
    generalAccessMode,
    generalRole,
    setGeneralRole,
    ...search,
    setChildDropdownOpen,
    isCopied,
    isSaving,
    isReviewing: reviewRequestMutation.isPending,
    handleSelectUser,
    handleAddCollaborators,
    handleRoleChange,
    handleGeneralAccessModeChange,
    handleCopyLink,
    handleSaveAndClose,
    handleReviewRequest,
  };
}
