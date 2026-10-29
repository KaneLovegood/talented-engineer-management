'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  checkCriterionCompatibility,
  createCriterionDeclaration,
} from '@/features/achievements/api/achievements.api';
import { CompatibilityIssuesView } from '@/features/achievements/components/compatibility-issues-view';
import {
  achievementWarehouseQueryOptions,
  warehouseQueryKeys,
} from '@/features/achievements/hooks/achievement-warehouse.queries';
import type {
  ActiveCycleCriterion,
  CriterionCompatibilityResponse,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';
import { notification, notifyApiError } from '@/lib/notification';

interface WarehousePickerModalProps {
  criterion: ActiveCycleCriterion;
  cycleId: string;
  isOpen: boolean;
  onClose: () => void;
  onDeclareNew: () => void;
  onOpenDeclarationWithPrefill: (
    compatibility: CriterionCompatibilityResponse,
    sourceItem: StudentAchievement,
  ) => void;
  onSelectCreated: (createdId: string) => Promise<void> | void;
}

export function WarehousePickerModal({
  criterion,
  cycleId,
  isOpen,
  onClose,
  onDeclareNew,
  onOpenDeclarationWithPrefill,
  onSelectCreated,
}: WarehousePickerModalProps) {
  const queryClient = useQueryClient();
  const warehouseQuery = useQuery(achievementWarehouseQueryOptions(isOpen));
  const warehouseItems = warehouseQuery.data?.items ?? [];
  const warehouseSummary = warehouseQuery.data?.summary ?? null;

  const [filterMode, setFilterMode] = useState<'MATCHING' | 'ALL'>('MATCHING');
  const [selectedItem, setSelectedItem] = useState<StudentAchievement | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [compatibility, setCompatibility] = useState<CriterionCompatibilityResponse | null>(null);
  const [saveToWarehouse, setSaveToWarehouse] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const matchingItems = useMemo(() => {
    if (!criterion.achievementTypeId) {
      return warehouseItems;
    }
    return warehouseItems.filter(
      (item) => item.achievementType?.id === criterion.achievementTypeId,
    );
  }, [warehouseItems, criterion.achievementTypeId]);

  const displayedItems =
    filterMode === 'MATCHING' && matchingItems.length > 0 ? matchingItems : warehouseItems;

  const resetState = () => {
    setSelectedItem(null);
    setCheckingId(null);
    setCompatibility(null);
    setSaveToWarehouse(false);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleChooseItem = async (item: StudentAchievement) => {
    setCheckingId(item.id);
    setSelectedItem(item);
    try {
      const result = await checkCriterionCompatibility(cycleId, criterion.code, item.id);
      setCompatibility(result);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể kiểm tra tương thích của mục này.',
      });
      setSelectedItem(null);
    } finally {
      setCheckingId(null);
    }
  };

  const handleConfirmReusedDeclaration = async () => {
    if (!compatibility || !selectedItem || isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      const created = await createCriterionDeclaration(cycleId, criterion.code, {
        expectedCriteriaVersionId: compatibility.criteriaVersionId,
        sourceAchievementId: selectedItem.id,
        saveToWarehouse,
      });

      await onSelectCreated(created.id);
      void queryClient.invalidateQueries({
        queryKey: warehouseQueryKeys.all,
      });
      notification.success('Đã tạo bản khai cho tiêu chí từ kho cá nhân!');
      handleClose();
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tạo bản khai cho tiêu chí. Vui lòng thử lại.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="warehouse-picker-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs duration-200"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 p-5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-10 place-items-center rounded-2xl bg-blue-50 text-blue-700">
              <Archive className="size-5" />
            </div>
            <div>
              <h3 id="warehouse-picker-title" className="text-base font-bold text-slate-900">
                {compatibility
                  ? compatibility.matches
                    ? 'Xác nhận dùng thành tích'
                    : 'Cần bổ sung thông tin'
                  : 'Chọn thành tích từ kho'}
              </h3>
              <p className="text-xs text-slate-500">
                Tiêu chí: <strong>{criterion.name}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {compatibility ? (
            compatibility.matches ? (
              /* Step 2A: Matches = true */
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                  <div>
                    <p className="font-semibold text-emerald-950">
                      Thành tích phù hợp hoàn toàn với tiêu chí!
                    </p>
                    <p className="mt-0.5 leading-relaxed text-emerald-800">
                      Dữ liệu có thể được tái sử dụng trực tiếp để tạo bản khai mới riêng cho đợt
                      xét tuyển.
                    </p>
                  </div>
                </div>

                {selectedItem && (
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">
                        {cleanAchievementTitle(selectedItem.title, selectedItem.numericValue)}
                      </span>
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                        {selectedItem.achievementType?.name}
                      </span>
                    </div>
                    {selectedItem.issuer && (
                      <p className="text-xs text-slate-500">
                        Cấp bởi: {selectedItem.issuer} • Ngày cấp:{' '}
                        {selectedItem.issuedDate?.slice(0, 10)}
                      </p>
                    )}
                    {compatibility.reusedFields.length > 0 && (
                      <div className="border-t border-slate-200/70 pt-2">
                        <span className="mb-1 block text-[11px] font-medium text-slate-500">
                          Các trường tái sử dụng:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {compatibility.reusedFields.map((field) => (
                            <span
                              key={field}
                              className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                            >
                              {field}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 rounded-2xl border border-blue-100 bg-blue-50/50 p-3.5 text-xs text-blue-900">
                  <p className="leading-relaxed">
                    💡 <strong>Lưu ý:</strong> Hệ thống sẽ tạo một bản khai riêng cho đợt xét tuyển
                    này. Bản gốc trong kho cá nhân của bạn được giữ nguyên và không bị thay đổi.
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 pt-1 font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={saveToWarehouse}
                      onChange={(e) => setSaveToWarehouse(e.target.checked)}
                      className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Lưu thêm một bản sao mới vào kho cá nhân</span>
                  </label>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetState}
                    disabled={isSubmitting}
                  >
                    <ArrowLeft className="mr-1.5 size-3.5" /> Chọn mục khác
                  </Button>
                  <Button
                    type="button"
                    onClick={handleConfirmReusedDeclaration}
                    disabled={isSubmitting}
                    className="bg-accent hover:bg-accent-strong text-white"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" /> Đang tạo bản khai...
                      </>
                    ) : (
                      <>
                        <Check className="mr-1.5 size-3.5" /> Xác nhận sử dụng
                      </>
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              /* Step 2B: Matches = false */
              <div className="space-y-4">
                <CompatibilityIssuesView issues={compatibility.issues} />

                <p className="text-xs leading-relaxed text-slate-500">
                  Bạn có thể mở biểu mẫu khai báo với các thông tin đã được điền sẵn từ thành tích
                  này, sau đó bổ sung các trường còn thiếu để hoàn tất.
                </p>

                <div className="flex items-center justify-between pt-2">
                  <Button type="button" variant="outline" onClick={resetState}>
                    <ArrowLeft className="mr-1.5 size-3.5" /> Chọn mục khác
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      if (selectedItem) {
                        onOpenDeclarationWithPrefill(compatibility, selectedItem);
                        handleClose();
                      }
                    }}
                    className="bg-accent hover:bg-accent-strong text-white"
                  >
                    Điền bổ sung thông tin <ChevronRight className="ml-1.5 size-3.5" />
                  </Button>
                </div>
              </div>
            )
          ) : (
            /* Step 1: List warehouse items */
            <div className="space-y-3">
              {/* Filter tabs if matching exists */}
              {matchingItems.length > 0 && matchingItems.length !== warehouseItems.length && (
                <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setFilterMode('MATCHING')}
                    className={`flex-1 rounded-lg px-2.5 py-1 transition ${
                      filterMode === 'MATCHING'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cùng loại thành tích ({matchingItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterMode('ALL')}
                    className={`flex-1 rounded-lg px-2.5 py-1 transition ${
                      filterMode === 'ALL'
                        ? 'bg-white text-blue-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tất cả trong kho ({warehouseItems.length})
                  </button>
                </div>
              )}

              {displayedItems.length === 0 ? (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
                  <Archive className="mx-auto size-8 text-slate-400" />
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-800">
                      Kho cá nhân chưa có thành tích nào phù hợp
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Bạn có thể khai báo một thành tích mới trực tiếp cho tiêu chí này.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      handleClose();
                      onDeclareNew();
                    }}
                    className="bg-accent hover:bg-accent-strong text-white"
                  >
                    <Plus className="mr-1.5 size-3.5" /> Khai báo mới ngay
                  </Button>
                </div>
              ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {displayedItems.map((item) => {
                    const isChecking = checkingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition-all hover:border-blue-300 hover:bg-blue-50/20"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {cleanAchievementTitle(item.title, item.numericValue)}
                            </span>
                            <span className="py-0.2 rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">
                              {item.achievementType?.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {item.issuer ? `Cấp bởi: ${item.issuer} • ` : ''}
                            {item.issuedDate ? `Ngày: ${item.issuedDate.slice(0, 10)} • ` : ''}
                            {item.evidence?.length ?? 0} minh chứng
                          </p>
                        </div>

                        <Button
                          type="button"
                          size="sm"
                          disabled={Boolean(checkingId)}
                          onClick={() => handleChooseItem(item)}
                          className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white"
                        >
                          {isChecking ? <Loader2 className="size-3.5 animate-spin" /> : 'Sử dụng'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
