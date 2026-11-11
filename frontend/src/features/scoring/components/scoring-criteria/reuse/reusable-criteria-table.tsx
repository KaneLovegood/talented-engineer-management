'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, Copy, ExternalLink, FileText, LoaderCircle } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import { reusableCriterionQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { ReusableCriterionSummary } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

interface ReusableCriterionTableRowProps {
  criterion: ReusableCriterionSummary;
  checked: boolean;
  selectionDisabled: boolean;
  onToggleSelect: () => void;
}

function ReusableCriterionTableRow({
  criterion,
  checked,
  selectionDisabled,
  onToggleSelect,
}: ReusableCriterionTableRowProps) {
  const [expanded, setExpanded] = useState(false);
  const detailQuery = useQuery(reusableCriterionQueryOptions(criterion.id, expanded));

  return (
    <>
      <tr
        className={`border-line border-b transition-colors select-none ${
          checked ? 'bg-accent/5' : 'bg-white hover:bg-slate-50/80'
        }`}
      >
        {/* 1. Cột Checkbox */}
        <td className="w-12 px-3 py-2.5 text-center align-middle">
          <input
            type="checkbox"
            checked={checked}
            disabled={selectionDisabled}
            onChange={onToggleSelect}
            aria-label={`Chọn tiêu chí ${criterion.name}`}
            className="accent-accent size-4 cursor-pointer align-middle disabled:cursor-not-allowed"
          />
        </td>

        {/* 2. Cột Tiêu chí & Mô tả */}
        <td className="min-w-[240px] px-3 py-2.5 align-middle">
          <div className="flex flex-col">
            <button
              type="button"
              onClick={selectionDisabled ? undefined : onToggleSelect}
              className={`text-left text-xs font-semibold transition-colors ${
                selectionDisabled
                  ? 'text-fg cursor-default'
                  : 'text-fg hover:text-accent cursor-pointer'
              }`}
            >
              {criterion.name}
            </button>
            {criterion.description ? (
              <p
                className="text-fg-subtle line-clamp-1 text-[11px] leading-tight"
                title={criterion.description}
              >
                {criterion.description}
              </p>
            ) : null}
          </div>
        </td>

        {/* 3. Cột Điểm tối đa */}
        <td className="w-32 px-3 py-2.5 text-right align-middle whitespace-nowrap">
          <span className="text-accent text-xs font-bold">{criterion.maxScore} điểm</span>
        </td>

        {/* 4. Cột Trọng số */}
        <td className="w-28 px-3 py-2.5 text-center align-middle whitespace-nowrap">
          <span className="text-fg-subtle text-xs font-medium">x{criterion.weight}</span>
        </td>

        {/* 5. Cột Mở rộng xem chi tiết */}
        <td className="w-24 px-3 py-2.5 text-center align-middle whitespace-nowrap">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            title={expanded ? 'Thu gọn chi tiết' : 'Xem chi tiết quy tắc'}
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg mx-auto grid size-7 place-items-center rounded-lg transition-colors"
          >
            {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
        </td>
      </tr>

      {/* Row hiển thị chi tiết khi mở rộng */}
      {expanded && (
        <tr className="border-line border-b bg-slate-50/60">
          <td colSpan={5} className="px-6 py-4">
            <div className="space-y-2.5">
              {detailQuery.isPending ? (
                <DetailSkeleton className="bg-bg" label="Đang tải chi tiết quy tắc..." />
              ) : detailQuery.error ? (
                <p role="alert" className="bg-danger-soft text-danger rounded-lg p-2.5 text-xs">
                  {scoringErrorMessage(detailQuery.error)}
                </p>
              ) : detailQuery.data ? (
                <CriterionScoringSummary
                  inputSchema={detailQuery.data.inputSchema}
                  scoring={detailQuery.data.scoring}
                />
              ) : null}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

interface ReusableCriteriaTableProps {
  criteria: ReusableCriterionSummary[];
  selectedCriterionIds: string[];
  copyFormTemplate: boolean;
  selectionDisabled: boolean;
  isCopying: boolean;
  onToggleSelectCriterion: (criterionId: string) => void;
  onSelectMultipleCriteria?: (criterionIds: string[], select: boolean) => void;
  onCopySelectedCriteria?: (criterionIds: string[]) => void;
  onCopyAllWithTemplate?: () => void;
  previewUrl?: string;
}

export function ReusableCriteriaTable({
  criteria,
  selectedCriterionIds,
  copyFormTemplate,
  selectionDisabled,
  isCopying,
  onToggleSelectCriterion,
  onSelectMultipleCriteria,
  onCopySelectedCriteria,
  onCopyAllWithTemplate,
  previewUrl,
}: ReusableCriteriaTableProps) {
  const masterCheckboxRef = useRef<HTMLInputElement | null>(null);
  const [includeFormTemplate, setIncludeFormTemplate] = useState(false);

  const selectedInCurrentList = criteria.filter(
    (c) => copyFormTemplate || selectedCriterionIds.includes(c.id),
  );
  const selectedCount = selectedInCurrentList.length;
  const allSelected = criteria.length > 0 && selectedCount === criteria.length;
  const someSelected = selectedCount > 0 && !allSelected;
  const isFormTemplateIncluded = allSelected && includeFormTemplate;

  useEffect(() => {
    if (masterCheckboxRef.current) {
      masterCheckboxRef.current.indeterminate = someSelected && !copyFormTemplate;
    }
  }, [someSelected, copyFormTemplate]);

  function handleMasterToggle() {
    if (selectionDisabled || copyFormTemplate) {
      return;
    }
    const currentIds = criteria.map((c) => c.id);
    if (allSelected) {
      onSelectMultipleCriteria?.(currentIds, false);
    } else {
      onSelectMultipleCriteria?.(currentIds, true);
    }
  }

  function handleCopy() {
    if (isFormTemplateIncluded && onCopyAllWithTemplate) {
      onCopyAllWithTemplate();
    } else if (onCopySelectedCriteria) {
      onCopySelectedCriteria(selectedInCurrentList.map((c) => c.id));
    }
  }

  const totalPointsSelected = selectedInCurrentList.reduce((sum, c) => sum + (c.maxScore ?? 0), 0);

  return (
    <div className="space-y-3">
      {/* Toolbar tóm tắt và hành động */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-fg-subtle">
            Đã chọn:{' '}
            <strong className="text-fg">
              {copyFormTemplate ? criteria.length : selectedCount}
            </strong>
            /{criteria.length} tiêu chí
          </span>
          {selectedCount > 0 && (
            <>
              <span className="text-fg-subtle">·</span>
              <span className="text-accent font-semibold">
                Tổng điểm: {totalPointsSelected} điểm
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {previewUrl ? (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="border-line text-fg hover:text-accent hover:border-accent inline-flex h-8 items-center gap-1.5 rounded-lg border bg-white px-3 text-xs font-semibold shadow-2xs transition-all"
              title="Mở xem thử mẫu đơn trong tab mới"
            >
              <FileText className="size-3.5" />
              <span>Xem thử mẫu đơn</span>
              <ExternalLink className="text-fg-subtle size-3" />
            </a>
          ) : null}

          {/* Dấu check Sao chép kèm mẫu đơn (chỉ được chọn khi sao chép toàn bộ tiêu chí) */}
          <div
            className="inline-flex items-center"
            title={
              allSelected
                ? 'Sao chép kèm mẫu đơn của bộ tiêu chí này'
                : 'Chỉ áp dụng sao chép mẫu đơn khi bạn chọn toàn bộ tiêu chí của bộ tiêu chí này'
            }
          >
            <label
              onClick={(e) => {
                if (!allSelected) {
                  e.preventDefault();
                  notification.info('Chỉ mở khoá khi sao chép tất cả tiêu chí');
                }
              }}
              className={`inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors select-none ${
                allSelected
                  ? 'border-line text-fg hover:border-accent/50 cursor-pointer bg-white'
                  : 'border-line/60 bg-surface-2/60 text-fg-subtle/70 cursor-not-allowed'
              }`}
            >
              <input
                type="checkbox"
                checked={isFormTemplateIncluded}
                disabled={!allSelected || selectionDisabled || isCopying}
                onChange={(e) => {
                  if (allSelected) {
                    setIncludeFormTemplate(e.target.checked);
                  }
                }}
                className={`accent-accent size-3.5 ${
                  allSelected ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                }`}
              />
              <span>Sao chép kèm mẫu đơn</span>
            </label>
          </div>

          {/* Nút thực hiện sao chép */}
          {!copyFormTemplate &&
            selectedCount > 0 &&
            (onCopySelectedCriteria || onCopyAllWithTemplate) && (
              <Button
                type="button"
                size="sm"
                disabled={isCopying || selectionDisabled}
                onClick={handleCopy}
                title={
                  isFormTemplateIncluded
                    ? 'Sao chép toàn bộ tiêu chí kèm mẫu đơn'
                    : `Sao chép ${selectedCount} tiêu chí đã chọn`
                }
                className="bg-accent hover:bg-accent-strong relative h-8 text-xs font-semibold text-white shadow-xs"
              >
                {isCopying ? (
                  <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
                ) : (
                  <Copy aria-hidden="true" className="size-3.5" />
                )}
                <span>Sao chép</span>
                <span className="bg-danger absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white shadow-xs ring-2 ring-white">
                  {selectedCount}
                </span>
              </Button>
            )}
        </div>
      </div>

      {/* Bảng dữ liệu tiêu chí tinh gọn */}
      <div className="border-line overflow-hidden rounded-xl border bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="table-header-brand">
              <tr className="border-line bg-surface-2/80 text-fg-subtle border-b text-[11px] font-bold tracking-wider whitespace-nowrap uppercase">
                <th scope="col" className="w-12 px-3 py-2 text-center align-middle">
                  <input
                    ref={masterCheckboxRef}
                    type="checkbox"
                    checked={allSelected || copyFormTemplate}
                    disabled={selectionDisabled || copyFormTemplate}
                    onChange={handleMasterToggle}
                    aria-label="Chọn hoặc bỏ chọn tất cả tiêu chí trang này"
                    className="accent-accent size-4 cursor-pointer align-middle disabled:cursor-not-allowed"
                  />
                </th>
                <th scope="col" className="min-w-[240px] px-3 py-2 align-middle">
                  Tiêu chí
                </th>
                <th scope="col" className="w-32 px-3 py-2 text-right align-middle">
                  Điểm tối đa
                </th>
                <th scope="col" className="w-28 px-3 py-2 text-center align-middle">
                  Trọng số
                </th>
                <th scope="col" className="w-24 px-3 py-2 text-center align-middle">
                  Chi tiết
                </th>
              </tr>
            </thead>
            <tbody>
              {criteria.map((criterion) => {
                const checked = copyFormTemplate || selectedCriterionIds.includes(criterion.id);
                return (
                  <ReusableCriterionTableRow
                    key={criterion.id}
                    criterion={criterion}
                    checked={checked}
                    selectionDisabled={selectionDisabled}
                    onToggleSelect={() => onToggleSelectCriterion(criterion.id)}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
