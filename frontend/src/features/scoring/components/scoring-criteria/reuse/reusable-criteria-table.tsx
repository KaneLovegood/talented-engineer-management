'use client';

import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, ChevronDown, ChevronUp, Copy, LoaderCircle } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DetailSkeleton } from '@/components/ui/skeleton';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import { reusableCriterionQueryOptions } from '@/features/scoring/hooks/scoring.queries';
import type { ReusableCriterionSummary } from '@/features/scoring/types/scoring.types';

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
  const groupsCount = criterion.scoring?.groups?.length ?? 0;

  return (
    <>
      <tr
        className={`border-line border-b transition-colors select-none ${
          checked ? 'bg-accent/5' : 'bg-white hover:bg-slate-50/80'
        }`}
      >
        {/* 1. Cột Checkbox */}
        <td className="w-10 px-3 py-2.5 text-center align-middle">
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
        <td className="min-w-[200px] px-3 py-2.5 align-middle">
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

        {/* 3. Cột Quy tắc chấm */}
        <td className="w-36 px-3 py-2.5 text-center align-middle whitespace-nowrap">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
            <BookOpenCheck className="size-3 text-slate-500" />
            {groupsCount > 0 ? `${groupsCount} nhóm quy tắc` : 'Quy tắc'}
          </span>
        </td>

        {/* 4. Cột Điểm tối đa */}
        <td className="w-28 px-3 py-2.5 text-right align-middle whitespace-nowrap">
          <span className="text-accent text-xs font-bold">{criterion.maxScore} điểm</span>
        </td>

        {/* 5. Cột Trọng số */}
        <td className="w-20 px-3 py-2.5 text-center align-middle whitespace-nowrap">
          <span className="text-fg-subtle text-xs font-medium">x{criterion.weight}</span>
        </td>

        {/* 6. Cột Mở rộng xem chi tiết */}
        <td className="w-14 px-3 py-2.5 text-center align-middle">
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
        <tr className="border-line border-b bg-slate-50/70">
          <td colSpan={6} className="p-3.5">
            <div className="border-line rounded-xl border bg-white p-4 shadow-2xs">
              <h5 className="text-fg mb-3 text-xs font-bold">
                Chi tiết quy tắc chấm: {criterion.name}
              </h5>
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
}: ReusableCriteriaTableProps) {
  const masterCheckboxRef = useRef<HTMLInputElement | null>(null);

  const selectedInCurrentList = criteria.filter(
    (c) => copyFormTemplate || selectedCriterionIds.includes(c.id),
  );
  const selectedCount = selectedInCurrentList.length;
  const allSelected = criteria.length > 0 && selectedCount === criteria.length;
  const someSelected = selectedCount > 0 && !allSelected;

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
          {!copyFormTemplate && selectedCount > 0 && onCopySelectedCriteria && (
            <Button
              type="button"
              size="sm"
              disabled={isCopying || selectionDisabled}
              onClick={() => onCopySelectedCriteria(selectedInCurrentList.map((c) => c.id))}
              className="bg-accent hover:bg-accent-strong h-8 text-xs font-semibold text-white shadow-xs"
            >
              {isCopying ? (
                <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
              ) : (
                <Copy aria-hidden="true" className="size-3.5" />
              )}
              Sao chép {selectedCount} tiêu chí đã chọn
            </Button>
          )}

          {onCopyAllWithTemplate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isCopying}
              onClick={onCopyAllWithTemplate}
              className="border-line text-accent hover:bg-accent-soft h-8 text-xs font-semibold"
            >
              {isCopying ? (
                <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
              ) : (
                <Copy aria-hidden="true" className="size-3.5" />
              )}
              Chọn toàn bộ & sao chép mẫu đơn
            </Button>
          )}
        </div>
      </div>

      {/* Bảng dữ liệu tiêu chí tinh gọn */}
      <div className="border-line overflow-hidden rounded-xl border bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-line bg-surface-2/80 text-fg-subtle border-b text-[11px] font-bold tracking-wider uppercase">
                <th scope="col" className="w-10 px-3 py-2 text-center align-middle">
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
                <th scope="col" className="min-w-[200px] px-3 py-2 align-middle">
                  Tiêu chí
                </th>
                <th scope="col" className="w-36 px-3 py-2 text-center align-middle">
                  Quy tắc chấm
                </th>
                <th scope="col" className="w-28 px-3 py-2 text-right align-middle">
                  Điểm tối đa
                </th>
                <th scope="col" className="w-20 px-3 py-2 text-center align-middle">
                  Trọng số
                </th>
                <th scope="col" className="w-14 px-3 py-2 text-center align-middle">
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
