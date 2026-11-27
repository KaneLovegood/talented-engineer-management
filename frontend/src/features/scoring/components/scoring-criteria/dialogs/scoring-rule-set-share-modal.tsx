'use client';

import {
  Building2,
  Check,
  CircleHelp,
  Globe,
  GraduationCap,
  Link2,
  LoaderCircle,
  X,
} from 'lucide-react';
import React from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';

import { ScoringRuleSetShareAddView } from './scoring-rule-set-share-add-view';
import { ScoringRuleSetShareEmailView } from './scoring-rule-set-share-email-view';
import { ScoringRuleSetShareHelpModal } from './scoring-rule-set-share-help-modal';
import {
  ShareCollaboratorsList,
  ShareGeneralAccessSection,
  SharePendingRequestsList,
  ShareUserSearchPortal,
} from './scoring-rule-set-share-sections';
import { useRuleSetShareModal } from './use-rule-set-share-modal';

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
  const modal = useRuleSetShareModal({ ruleSetId, isOpen, onClose, canManageSharing });

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const ScopeIcon =
    modal.sharing?.publicationScope === 'SCHOOL_WIDE'
      ? Globe
      : modal.sharing?.publicationScope === 'SECTOR'
        ? GraduationCap
        : Building2;

  return createPortal(
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        onMouseDown={(event) =>
          event.target === event.currentTarget && !modal.isSaving && onClose()
        }
        className="backdrop-blur-2xs bg-overlay fixed inset-0 z-[120] grid place-items-center overflow-y-auto p-3 sm:p-4"
      >
        <section className="bg-surface text-fg border-line my-4 w-full max-w-[520px] rounded-3xl border p-5 shadow-2xl transition-all sm:my-8 sm:p-6">
          {modal.currentView === 'EMAIL' ? (
            <ScoringRuleSetShareEmailView
              ruleSetName={modal.ruleSetName}
              collaborators={modal.collaborators}
              ownerEmail={modal.sharing?.owner?.email}
              onBack={() => modal.setCurrentView('MAIN')}
            />
          ) : modal.currentView === 'ADD' ? (
            <ScoringRuleSetShareAddView
              ruleSetName={modal.ruleSetName}
              scopeBadgeLabel={modal.scopeBadgeLabel}
              initialUsers={modal.pendingUsersForAdd}
              ownerId={modal.sharing?.owner?.id}
              ownerCode={modal.sharing?.owner?.institutionalCode}
              existingCollaboratorCodes={modal.collaborators.map((c) => c.institutionalCode)}
              isSubmitting={modal.isSaving}
              onDropdownOpenChange={modal.setChildDropdownOpen}
              onAdd={modal.handleAddCollaborators}
              onBack={() => {
                modal.setPendingUsersForAdd([]);
                modal.setCurrentView('MAIN');
              }}
              onCopyLink={modal.handleCopyLink}
              isCopied={modal.isCopied}
              onOpenHelp={() => modal.setIsHelpOpen(true)}
            />
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1 pr-2">
                  <h2
                    id="share-modal-title"
                    className="font-heading text-fg text-[22px] leading-tight font-normal"
                  >
                    Chia sẻ
                  </h2>
                  <p className="text-fg-muted mt-1 text-sm leading-snug font-normal break-words">
                    &quot;{modal.ruleSetName}&quot;
                  </p>
                  {!modal.isLoading && modal.sharing ? (
                    <div className="mt-2.5">
                      <span className="border-accent/30 bg-accent-soft text-accent inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium">
                        <ScopeIcon className="text-accent size-3.5 shrink-0" />
                        <span className="truncate">Phạm vi hiển thị: {modal.scopeBadgeLabel}</span>
                      </span>
                    </div>
                  ) : null}
                </div>
                <div className="text-fg-muted flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => modal.setIsHelpOpen(true)}
                    title="Trợ giúp"
                    aria-label="Trợ giúp"
                    className="text-fg-muted hover:bg-surface-2 hover:text-fg grid size-8 place-items-center rounded-full transition-colors"
                  >
                    <CircleHelp className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={modal.isSaving}
                    title="Đóng"
                    aria-label="Đóng"
                    className="text-fg-subtle hover:bg-surface-2 hover:text-fg grid size-8 place-items-center rounded-full transition-colors disabled:opacity-50"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>

              {modal.isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <LoaderCircle className="text-accent size-8 animate-spin" />
                </div>
              ) : (
                <div className="mt-5 space-y-6">
                  {modal.effectiveCanManageSharing ? (
                    <div ref={modal.searchAnchorRef} className="relative">
                      <div className="group border-line-strong focus-within:border-accent relative rounded-lg border px-3.5 py-3 transition-colors focus-within:border-2">
                        <label
                          htmlFor="share-main-search-input"
                          className="bg-surface text-fg-muted group-focus-within:text-accent pointer-events-none absolute -top-2 left-3 px-1 text-xs transition-colors group-focus-within:font-medium"
                        >
                          Thêm người
                        </label>
                        <input
                          id="share-main-search-input"
                          type="text"
                          value={modal.searchQuery}
                          onChange={(e) => modal.setSearchQuery(e.target.value)}
                          placeholder="Thêm Chủ nhiệm ngành / Người phụ trách bằng email, tên hoặc mã..."
                          className="text-fg placeholder:text-fg-subtle w-full bg-transparent pr-6 text-sm outline-none"
                        />
                        {modal.isSearching && (
                          <LoaderCircle className="text-fg-subtle absolute top-3.5 right-3 size-4 animate-spin" />
                        )}
                      </div>

                      <ShareUserSearchPortal
                        open={modal.isDropdownOpen}
                        anchorRef={modal.searchAnchorRef}
                        onDismiss={() => modal.setIsDropdownOpen(false)}
                        users={modal.searchResults}
                        onSelect={modal.handleSelectUser}
                        maxHeight={224}
                      />
                    </div>
                  ) : null}

                  <SharePendingRequestsList
                    requests={modal.pendingRequestsList}
                    canManageSharing={modal.effectiveCanManageSharing}
                    isReviewing={modal.isReviewing}
                    onReview={modal.handleReviewRequest}
                  />

                  <ShareCollaboratorsList
                    owner={modal.sharing?.owner}
                    collaborators={modal.collaborators}
                    canManageSharing={modal.effectiveCanManageSharing}
                    onRoleChange={modal.handleRoleChange}
                    onCopyLink={modal.handleCopyLink}
                    onOpenEmailView={() => modal.setCurrentView('EMAIL')}
                  />

                  <ShareGeneralAccessSection
                    generalAccessMode={modal.generalAccessMode}
                    generalRole={modal.generalRole}
                    scopeTargetLabel={modal.scopeTargetLabel}
                    canManageSharing={modal.effectiveCanManageSharing}
                    onGeneralAccessModeChange={modal.handleGeneralAccessModeChange}
                    onGeneralRoleChange={modal.setGeneralRole}
                  />
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill"
                  onClick={modal.handleCopyLink}
                >
                  {modal.isCopied ? (
                    <Check className="text-ok size-4" />
                  ) : (
                    <Link2 className="text-accent size-4" />
                  )}
                  <span>
                    {modal.isCopied ? 'Đã sao chép đường liên kết' : 'Sao chép đường liên kết'}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill"
                  onClick={modal.handleSaveAndClose}
                  disabled={modal.isSaving || modal.isLoading}
                >
                  {modal.isSaving ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  Xong
                </Button>
              </div>
            </>
          )}
        </section>
      </div>

      <ScoringRuleSetShareHelpModal
        isOpen={modal.isHelpOpen}
        onClose={() => modal.setIsHelpOpen(false)}
      />
    </>,
    document.body,
  );
}
