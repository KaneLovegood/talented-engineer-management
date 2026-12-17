'use client';

import { useQuery } from '@tanstack/react-query';
import { Archive, ArrowLeft, ChevronRight, Loader2, Plus, X } from 'lucide-react';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  checkCriterionCompatibility,
  createCriterionDeclaration,
} from '@/features/achievements/api/achievements.api';
import { CompatibilityIssuesView } from '@/features/achievements/components/compatibility-issues-view';
import { WarehouseSaveOptions } from '@/features/achievements/components/warehouse-save-options';
import { achievementWarehouseQueryOptions } from '@/features/achievements/hooks/achievement-warehouse.queries';
import { findEquivalentCriterionDeclaration } from '@/features/achievements/lib/criterion-declaration-dedup';
import type {
  ActiveCycleCriterion,
  CriterionCompatibilityResponse,
  StudentAchievement,
  WarehouseReuseSaveMode,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';
import { notification, notifyApiError } from '@/lib/notification';

interface WarehousePickerModalProps {
  criterion: ActiveCycleCriterion;
  cycleId: string;
  existingDeclarations?: readonly StudentAchievement[];
  hasSelectedAchievement: boolean;
  isOpen: boolean;
  onClose: () => void;
  onDeclareNew: () => void;
  onOpenDeclarationWithPrefill: (
    compatibility: CriterionCompatibilityResponse,
    sourceItem: StudentAchievement,
    saveMode: WarehouseReuseSaveMode,
  ) => void;
  onSelectCreated: (createdId: string) => Promise<void> | void;
  onSelectExisting?: (existingId: string) => Promise<void> | void;
  selectedIds?: readonly string[];
}

export function WarehousePickerModal({
  criterion,
  cycleId,
  existingDeclarations = [],
  hasSelectedAchievement,
  isOpen,
  onClose,
  onDeclareNew,
  onOpenDeclarationWithPrefill,
  onSelectCreated,
  onSelectExisting,
  selectedIds = [],
}: WarehousePickerModalProps) {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const warehouseQuery = useQuery(achievementWarehouseQueryOptions(isOpen));
  const warehouseItems = warehouseQuery.data?.items ?? [];

  const [filterMode, setFilterMode] = useState<'MATCHING' | 'ALL'>('MATCHING');
  const [selectedItem, setSelectedItem] = useState<StudentAchievement | null>(null);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [compatibility, setCompatibility] = useState<CriterionCompatibilityResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveMode, setSaveMode] = useState<WarehouseReuseSaveMode | null>(null);
  const canAdd = warehouseQuery.data?.summary.canStore !== false;
  const needsDetails = Boolean(compatibility);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      titleRef.current?.focus();
    }
  }, [isOpen, needsDetails]);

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
    setSaveMode(null);
    setIsSubmitting(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleChooseItem = async (
    item: StudentAchievement,
    existingMatch: StudentAchievement | null,
  ) => {
    if (checkingId || isSubmitting) {
      return;
    }
    if (existingMatch) {
      if (selectedIds.includes(existingMatch.id)) {
        notification.info('Thành tích này đã có và đang được chọn trong tiêu chí hiện tại.');
        handleClose();
        return;
      }
      setIsSubmitting(true);
      setCheckingId(item.id);
      try {
        await (onSelectExisting ?? onSelectCreated)(existingMatch.id);
        notification.info('Thành tích này đã có trong tiêu chí — đã chọn bản khai hiện có.');
        handleClose();
      } catch (error) {
        notifyApiError(error, {
          fallback: 'Không thể chọn bản khai hiện có. Vui lòng thử lại.',
        });
      } finally {
        setIsSubmitting(false);
        setCheckingId(null);
      }
      return;
    }
    setCheckingId(item.id);
    try {
      const result = await checkCriterionCompatibility(cycleId, criterion.code, item.id);
      if (result.matches) {
        await addFromWarehouse(item, result);
      } else {
        setSelectedItem(item);
        setCompatibility(result);
      }
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể kiểm tra thành tích này. Vui lòng thử lại.',
      });
      setSelectedItem(null);
    } finally {
      setCheckingId(null);
    }
  };

  const addFromWarehouse = async (
    item: StudentAchievement,
    result: CriterionCompatibilityResponse,
  ) => {
    const floor = isAchievementBelowFloor({ attributes: result.prefill.attributes }, criterion);
    if (floor.isBelow) {
      notification.warning(`Thành tích chưa đáp ứng yêu cầu của tiêu chí. ${floor.label}`);
      return;
    }
    setIsSubmitting(true);
    try {
      const created = await createCriterionDeclaration(cycleId, criterion.code, {
        expectedCriteriaVersionId: result.criteriaVersionId,
        sourceAchievementId: item.id,
        saveToWarehouse: false,
      });

      try {
        await onSelectCreated(created.id);
        notification.success('Đã thêm thành tích vào bản nháp hồ sơ.');
      } catch (error) {
        notifyApiError(error, {
          fallback: 'Đã tạo bản khai. Vui lòng kiểm tra lại lựa chọn trong hồ sơ.',
        });
      }
      handleClose();
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể thêm thành tích vào hồ sơ. Vui lòng thử lại.',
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
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !checkingId && !isSubmitting) {
          event.stopPropagation();
          handleClose();
        }
      }}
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
              <h3
                id={titleId}
                ref={titleRef}
                tabIndex={-1}
                className="text-base font-bold text-slate-900 focus:outline-none"
              >
                {compatibility ? 'Cần bổ sung thông tin' : 'Chọn thành tích từ kho'}
              </h3>
              <p className="text-xs text-slate-500">
                Tiêu chí: <strong>{criterion.name}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={Boolean(checkingId) || isSubmitting}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {compatibility && selectedItem ? (
            <div className="space-y-4">
              <p className="text-fg text-sm font-semibold break-words">
                {cleanAchievementTitle(selectedItem.title, selectedItem.numericValue)}
              </p>
              <CompatibilityIssuesView issues={compatibility.issues} />
              <WarehouseSaveOptions value={saveMode} onChange={setSaveMode} canAdd={canAdd} />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button type="button" variant="outline" onClick={resetState}>
                  <ArrowLeft className="mr-1.5 size-3.5" /> Chọn mục khác
                </Button>
                <Button
                  type="button"
                  disabled={saveMode === null || (saveMode === 'add' && !canAdd)}
                  onClick={() => {
                    if (saveMode) {
                      onOpenDeclarationWithPrefill(compatibility, selectedItem, saveMode);
                      handleClose();
                    }
                  }}
                  className="bg-accent hover:bg-accent-strong text-white"
                >
                  Mở biểu mẫu <ChevronRight className="ml-1.5 size-3.5" />
                </Button>
              </div>
            </div>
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
                      Bạn có thể nộp minh chứng mới cho tiêu chí này.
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
                    <Plus className="mr-1.5 size-3.5" /> Nộp minh chứng mới
                  </Button>
                </div>
              ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {displayedItems.map((item) => {
                    const isChecking = checkingId === item.id;
                    const existingMatch = findEquivalentCriterionDeclaration(
                      item,
                      existingDeclarations,
                      criterion,
                    );
                    const isAlreadySelected = Boolean(
                      existingMatch && selectedIds.includes(existingMatch.id),
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col items-stretch gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 transition-all hover:border-blue-300 hover:bg-blue-50/20 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {cleanAchievementTitle(item.title, item.numericValue)}
                            </span>
                            <span className="py-0.2 rounded bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">
                              {item.achievementType?.name}
                            </span>
                            {isAlreadySelected ? (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Đang được chọn
                              </span>
                            ) : existingMatch ? (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Đã có trong tiêu chí
                              </span>
                            ) : null}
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
                          disabled={Boolean(checkingId) || isAlreadySelected}
                          onClick={() => handleChooseItem(item, existingMatch)}
                          className="shrink-0 self-end rounded-xl border border-blue-200 bg-blue-50 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 sm:self-start"
                        >
                          {isChecking ? (
                            <>
                              <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                              {isSubmitting ? 'Đang thêm…' : 'Đang kiểm tra…'}
                            </>
                          ) : isAlreadySelected ? (
                            'Đã có trong tiêu chí'
                          ) : existingMatch ? (
                            'Chọn bản khai này'
                          ) : hasSelectedAchievement ? (
                            'Thay trong hồ sơ'
                          ) : (
                            'Thêm vào hồ sơ'
                          )}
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
