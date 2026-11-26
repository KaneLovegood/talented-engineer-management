'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  LoaderCircle,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { DEFAULT_CANVAS_BLOCKS } from '@/features/admission-cycles/types/application-form-template.types';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import {
  reusableCriteriaQueryOptions,
  reusableCriterionQueryOptions,
  reusableSourceVersionsQueryOptions,
  ruleSetFormTemplateQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type {
  ReusableCriterionSummary,
  ReusableSourceSummary,
} from '@/features/scoring/types/scoring.types';
import { openCriterionPreviewFromCriterion } from '@/features/scoring/utils/criterion-preview';
import { TemplatePreviewLightbox } from '@/features/template-library/components/template-preview-lightbox';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

import { formatReuseSourceSubtitle, REUSE_TEMPLATE_KIND_LABELS } from './reuse-source-toolbar';

const REUSE_FORM_PREVIEW_ID = '__reuse_source_form_preview__';

function DrawerCriterionRow({
  checked,
  criterion,
  disabled,
  onToggle,
}: {
  checked: boolean;
  criterion: ReusableCriterionSummary;
  disabled: boolean;
  onToggle: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const detailQuery = useQuery(reusableCriterionQueryOptions(criterion.id, expanded));

  return (
    <div className="border-line/50 border-b last:border-b-0">
      <div
        className={cn(
          'flex items-center gap-2.5 px-3 py-2.5 transition-colors',
          checked ? 'bg-drive-blue-container/25' : 'hover:bg-surface-2/60',
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={onToggle}
          aria-label={`Chọn tiêu chí ${criterion.name}`}
          className="accent-drive-blue size-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={onToggle}
          title={criterion.name}
          className={cn(
            'min-w-0 flex-1 cursor-pointer truncate text-left text-[13px] transition-colors disabled:cursor-default',
            checked ? 'text-fg font-semibold' : 'text-fg hover:text-drive-blue font-medium',
          )}
        >
          {criterion.name}
        </button>
        <span className="text-drive-blue shrink-0 text-xs font-bold whitespace-nowrap tabular-nums">
          {criterion.maxScore} đ
        </span>
        <span className="text-fg-subtle w-7 shrink-0 text-right text-[11px] whitespace-nowrap tabular-nums">
          ×{criterion.weight}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-label={expanded ? 'Thu gọn quy tắc' : 'Xem chi tiết quy tắc'}
          title={expanded ? 'Thu gọn quy tắc' : 'Xem quy tắc tính điểm'}
          className="text-fg-subtle hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition-colors outline-none focus-visible:ring-2"
        >
          {expanded ? (
            <ChevronDown className="size-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded ? (
        <div className="bg-surface-2/45 border-line/45 border-t px-4 py-3 pl-9">
          {detailQuery.isPending ? (
            <DetailSkeleton className="bg-drive-surface" label="Đang tải quy tắc..." />
          ) : detailQuery.error ? (
            <p role="alert" className="bg-danger-soft text-danger rounded-lg p-2.5 text-xs">
              {scoringErrorMessage(detailQuery.error)}
            </p>
          ) : detailQuery.data ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                {criterion.description ? (
                  <p className="text-fg-muted min-w-0 flex-1 text-xs leading-relaxed">
                    {criterion.description}
                  </p>
                ) : (
                  <span className="flex-1" />
                )}
                <button
                  type="button"
                  onClick={() => openCriterionPreviewFromCriterion(detailQuery.data)}
                  title="Mở biểu mẫu tiêu chí ở tab trình duyệt mới"
                  className="border-line/80 bg-drive-surface text-drive-blue hover:bg-drive-blue-container/40 focus-visible:ring-drive-blue/40 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2"
                >
                  <span>Xem biểu mẫu</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </button>
              </div>
              <CriterionScoringSummary
                inputSchema={detailQuery.data.inputSchema}
                scoring={detailQuery.data.scoring}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export interface ReuseSourceDrawerProps {
  error?: string | null;
  isCopying: boolean;
  onClose: () => void;
  onCopyAllWithTemplate: (sourceId: string, sourceVersionId: string) => Promise<void> | void;
  onCopySelected: (criterionIds: string[]) => Promise<void> | void;
  source: ReusableSourceSummary;
  targetName?: string;
  targetVersionId: string;
}

export function ReuseSourceDrawer({
  error,
  isCopying,
  onClose,
  onCopyAllWithTemplate,
  onCopySelected,
  source,
  targetName,
  targetVersionId,
}: ReuseSourceDrawerProps) {
  const openChildTab = useOpenChildWorkspaceTab();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [isFormPreviewOpen, setIsFormPreviewOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [criteriaPage, setCriteriaPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeFormTemplate, setIncludeFormTemplate] = useState(false);

  const versionsQuery = useQuery(reusableSourceVersionsQueryOptions(source.id, targetVersionId));
  const versions = versionsQuery.data?.items ?? [];
  const activeVersion = versions.find((v) => v.id === selectedVersionId) ?? versions[0] ?? null;
  const activeVersionId = activeVersion?.id ?? '';

  const criteriaQuery = useQuery(
    reusableCriteriaQueryOptions(
      activeVersionId,
      { limit: 50, page: criteriaPage },
      Boolean(activeVersionId),
    ),
  );
  const criteria = criteriaQuery.data?.items ?? [];
  const pagination = criteriaQuery.data?.pagination;

  const formTemplateQuery = useQuery(
    ruleSetFormTemplateQueryOptions(
      source.id,
      Boolean(source.id) && !versionsQuery.isPending,
      activeVersionId || undefined,
    ),
  );

  const formPreviewTemplate = useMemo<TemplateLibraryItem>(() => {
    const blocks =
      formTemplateQuery.data?.applicationFormTemplate?.blocks &&
      formTemplateQuery.data.applicationFormTemplate.blocks.length > 0
        ? formTemplateQuery.data.applicationFormTemplate.blocks
        : DEFAULT_CANVAS_BLOCKS;
    const versionSuffix = activeVersion ? ` (v${activeVersion.versionNumber})` : '';
    return {
      content: { blocks },
      createdAt: '',
      description: 'Biểu mẫu đơn xét tuyển đi kèm bộ tiêu chí nguồn.',
      facultyCode: null,
      id: REUSE_FORM_PREVIEW_ID,
      isActive: true,
      majorCode: null,
      name: `Mẫu đơn · ${source.name}${versionSuffix}`,
      ownerId: '',
      publicationScope: 'SCHOOL_WIDE',
      sourceTemplateId: null,
      templateType: 'ADMISSION_FORM',
      updatedAt: '',
    };
  }, [activeVersion, formTemplateQuery.data?.applicationFormTemplate?.blocks, source.name]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      if (previouslyFocused?.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    if (isFormPreviewOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isCopying) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCopying, isFormPreviewOpen, onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  const totalCriteria = pagination?.total ?? criteria.length;
  const selectedInPage = criteria.filter((item) => selectedIds.includes(item.id));
  const allOnPageSelected = criteria.length > 0 && selectedInPage.length === criteria.length;
  const allInSourceSelected = totalCriteria > 0 && selectedIds.length >= totalCriteria;
  const hasSavedFormTemplate = source.hasFormTemplate !== false;
  const canIncludeForm = hasSavedFormTemplate && allInSourceSelected && Boolean(activeVersionId);
  const effectiveIncludeForm = canIncludeForm && includeFormTemplate;
  const showSelectedPoints = !pagination || pagination.totalPages <= 1;
  const selectedPoints = selectedInPage.reduce((sum, item) => sum + (item.maxScore ?? 0), 0);
  const isFormPreviewLoading = versionsQuery.isPending || formTemplateQuery.isLoading;

  const handleToggleCriterion = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  const handleToggleAllOnPage = () => {
    const pageIds = criteria.map((item) => item.id);
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
      setIncludeFormTemplate(false);
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleVersionChange = (nextVersionId: string) => {
    setSelectedVersionId(nextVersionId);
    setCriteriaPage(1);
    setSelectedIds([]);
    setIncludeFormTemplate(false);
  };

  const handleSubmitCopy = () => {
    if (effectiveIncludeForm && activeVersionId) {
      void onCopyAllWithTemplate(source.id, activeVersionId);
    } else if (selectedIds.length > 0) {
      void onCopySelected(selectedIds);
    }
  };

  const handleOpenSourceDetail = () => {
    const detailHref =
      source.sourceOrigin === 'TEMPLATE_LIBRARY'
        ? `/dashboard/templates?templateId=${encodeURIComponent(source.id)}`
        : `/dashboard/scoring?action=manage&ruleSetId=${encodeURIComponent(source.id)}${
            activeVersionId ? `&versionId=${encodeURIComponent(activeVersionId)}` : ''
          }`;
    onClose();
    openChildTab(detailHref);
  };

  const metaLine = [
    formatReuseSourceSubtitle(source),
    source.entryCohortCode ? `Khóa ${source.entryCohortCode}` : null,
    source.templateKind
      ? (REUSE_TEMPLATE_KIND_LABELS[source.templateKind] ?? source.templateKind)
      : null,
    totalCriteria > 0 ? `${totalCriteria} tiêu chí` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      {createPortal(
        <div
          role="presentation"
          onMouseDown={(event) =>
            event.target === event.currentTarget && !isCopying && !isFormPreviewOpen && onClose()
          }
          className="animate-in fade-in fixed inset-0 z-[110] flex items-center justify-center bg-black/45 p-3 backdrop-blur-[1px] duration-150 sm:p-6"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reuse-drawer-title"
            className="border-line/80 bg-drive-surface animate-in zoom-in-95 flex max-h-[90dvh] min-h-[min(540px,86dvh)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] duration-150 sm:rounded-[28px]"
          >
            <header className="border-line/70 bg-drive-surface flex shrink-0 items-start justify-between gap-3 border-b px-5 py-4 sm:px-6">
              <div className="min-w-0 flex-1">
                <h2
                  id="reuse-drawer-title"
                  title={source.name}
                  className="text-fg truncate font-[family-name:var(--font-hanken)] text-base font-bold tracking-tight sm:text-xl"
                >
                  {source.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="text-fg-muted">{metaLine}</span>
                  {versions.length > 1 ? (
                    <select
                      aria-label="Chọn phiên bản nguồn"
                      value={activeVersionId}
                      onChange={(e) => handleVersionChange(e.target.value)}
                      className="border-line text-fg bg-surface-2 focus:border-drive-blue h-6 rounded-full border px-2 text-[11px] font-semibold outline-none"
                    >
                      {versions.map((ver) => (
                        <option key={ver.id} value={ver.id}>
                          v{ver.versionNumber} ({ver.status === 'PUBLISHED' ? 'Công bố' : 'Nháp'})
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                disabled={isCopying}
                onClick={onClose}
                aria-label="Đóng cửa sổ chọn tiêu chí"
                className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-drive-blue/40 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 disabled:opacity-45"
              >
                <X className="size-4.5" aria-hidden="true" />
              </button>
            </header>

            <div className="border-line/60 bg-surface-2/40 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 sm:px-6">
              <h3 className="text-fg text-xs font-semibold tracking-tight sm:text-[13px]">
                Các tiêu chí
                {totalCriteria > 0 ? (
                  <span className="text-fg-muted ml-1 font-medium tabular-nums">
                    ({totalCriteria})
                  </span>
                ) : null}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleOpenSourceDetail}
                  title="Mở trang cấu hình chi tiết của bộ tiêu chí trong thẻ hệ thống mới"
                  className="border-line/80 bg-drive-surface text-fg hover:bg-surface-2 hover:text-drive-blue focus-visible:ring-drive-blue/40 inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  <span>Xem chi tiết</span>
                </button>
                <button
                  type="button"
                  disabled={isFormPreviewLoading}
                  onClick={() => setIsFormPreviewOpen(true)}
                  title="Xem mẫu đơn xét tuyển đi kèm bộ tiêu chí này"
                  className="border-line/80 bg-drive-surface text-fg hover:bg-surface-2 hover:text-drive-blue focus-visible:ring-drive-blue/40 inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isFormPreviewLoading ? (
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <FileText className="size-3.5" aria-hidden="true" />
                  )}
                  <span>Xem mẫu đơn</span>
                </button>
                {criteria.length > 0 ? (
                  <button
                    type="button"
                    disabled={isCopying}
                    onClick={handleToggleAllOnPage}
                    className="text-drive-blue hover:bg-drive-blue-container/50 h-7.5 cursor-pointer rounded-full px-2.5 text-xs font-semibold transition-colors disabled:opacity-45"
                  >
                    {allOnPageSelected ? 'Bỏ chọn hết' : 'Chọn hết'}
                  </button>
                ) : null}
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="border-danger/30 bg-danger-soft text-danger mx-5 mt-3 flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium sm:mx-6"
              >
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="bg-surface-2/45 dark:bg-drive-bg min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
              {versionsQuery.isPending || (criteriaQuery.isPending && !criteria.length) ? (
                <DetailSkeleton label="Đang tải danh sách tiêu chí..." />
              ) : criteriaQuery.error ? (
                <p role="alert" className="bg-danger-soft text-danger rounded-xl p-4 text-xs">
                  {scoringErrorMessage(criteriaQuery.error)}
                </p>
              ) : criteria.length === 0 ? (
                <p className="text-fg-muted py-16 text-center text-xs">
                  Phiên bản này chưa có tiêu chí để sao chép.
                </p>
              ) : (
                <div className="border-line/70 bg-drive-surface overflow-hidden rounded-2xl border">
                  {criteria.map((criterion) => (
                    <DrawerCriterionRow
                      key={criterion.id}
                      criterion={criterion}
                      checked={selectedIds.includes(criterion.id)}
                      disabled={isCopying}
                      onToggle={() => handleToggleCriterion(criterion.id)}
                    />
                  ))}
                  {pagination && pagination.totalPages > 1 ? (
                    <div className="border-line/60 text-fg-muted flex items-center justify-between border-t px-4 py-3 text-xs">
                      <span className="tabular-nums">
                        Trang {pagination.page}/{pagination.totalPages}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="drive-outline"
                          shape="pill"
                          size="xs"
                          disabled={!pagination.hasPreviousPage || criteriaQuery.isFetching}
                          onClick={() => setCriteriaPage((p) => Math.max(1, p - 1))}
                        >
                          Trước
                        </Button>
                        <Button
                          type="button"
                          variant="drive-outline"
                          shape="pill"
                          size="xs"
                          disabled={!pagination.hasNextPage || criteriaQuery.isFetching}
                          onClick={() => setCriteriaPage((p) => p + 1)}
                        >
                          Sau
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <footer className="border-line/70 bg-drive-surface flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-fg-muted tabular-nums">
                  <strong className="text-fg">{selectedIds.length}</strong>/{totalCriteria} tiêu chí
                  {showSelectedPoints && selectedPoints > 0 ? (
                    <>
                      {' '}
                      · <strong className="text-drive-blue">{selectedPoints} đ</strong>
                    </>
                  ) : null}
                </span>

                <SimpleTooltip
                  content={
                    !hasSavedFormTemplate
                      ? 'Bộ tiêu chí nguồn chưa có mẫu đơn đã lưu'
                      : canIncludeForm
                        ? ''
                        : 'Chọn tất cả tiêu chí của bộ này để mở khóa sao chép mẫu đơn'
                  }
                  side="top"
                >
                  <label
                    className={cn(
                      'inline-flex items-center gap-1.5 font-medium select-none',
                      canIncludeForm
                        ? 'text-fg cursor-pointer'
                        : 'text-fg-subtle cursor-not-allowed opacity-70',
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={effectiveIncludeForm}
                      disabled={!canIncludeForm || isCopying}
                      onChange={(e) => setIncludeFormTemplate(e.target.checked)}
                      className="accent-drive-blue size-3.5 cursor-pointer disabled:cursor-not-allowed"
                    />
                    <span>Kèm mẫu đơn</span>
                  </label>
                </SimpleTooltip>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  disabled={isCopying}
                  onClick={onClose}
                >
                  Đóng
                </Button>
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill-sm"
                  disabled={isCopying || selectedIds.length === 0}
                  onClick={handleSubmitCopy}
                  title={targetName ? `Sao chép vào ${targetName}` : undefined}
                >
                  {isCopying ? (
                    <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {effectiveIncludeForm
                      ? 'Sao chép trọn bộ'
                      : selectedIds.length > 0
                        ? `Sao chép (${selectedIds.length})`
                        : 'Sao chép'}
                  </span>
                </Button>
              </div>
            </footer>
          </section>
        </div>,
        document.body,
      )}

      {isFormPreviewOpen ? (
        <TemplatePreviewLightbox
          initialTemplateId={REUSE_FORM_PREVIEW_ID}
          items={[formPreviewTemplate]}
          onClose={() => setIsFormPreviewOpen(false)}
        />
      ) : null}
    </>
  );
}
