'use client';

import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  LoaderCircle,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { uploadAchievementAttachment } from '@/features/achievements/api/achievements.api';
import type {
  ActiveCycleCriterion,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { CriterionFieldRenderer } from '@/features/scoring/components/scoring-criteria/criterion/criterion-field-renderer';
import { notification } from '@/lib/notification';

export interface CriterionEntryState {
  attributes: Record<string, unknown>;
  criterionCode: string;
  fileDetails?: Array<{ fileId: string; originalName: string; sizeBytes?: number }>;
  fileIds: string[];
  id: string;
  sourceAchievementId: string | null;
  sourceAchievementTitle?: string;
}

export function StudentCriterionDeclarationCard({
  availableAchievements = [],
  criterion,
  disabled = false,
  entries = [],
  errors = {},
  isExpanded = true,
  onAddEntry,
  onDeleteEntry,
  onToggleExpand,
  onUpdateEntry,
  submissionMethod = 'ONLINE',
}: {
  availableAchievements?: StudentAchievement[];
  criterion: ActiveCycleCriterion;
  disabled?: boolean;
  entries: CriterionEntryState[];
  errors?: Record<string, Record<string, string>>;
  isExpanded?: boolean;
  onAddEntry: (entry: CriterionEntryState) => void;
  onDeleteEntry: (entryId: string) => void;
  onToggleExpand?: () => void;
  onUpdateEntry: (entryId: string, patch: Partial<CriterionEntryState>) => void;
  submissionMethod?: 'ONLINE' | 'PAPER';
}) {
  const [showStorageModal, setShowStorageModal] = useState(false);
  const [uploadingEntryId, setUploadingEntryId] = useState<string | null>(null);

  const fields = criterion.inputSchema ?? [];

  const handleAddNew = () => {
    const initialAttrs: Record<string, unknown> = {};
    fields.forEach((f) => {
      initialAttrs[f.key] = f.type === 'number' ? '' : '';
    });
    const newEntry: CriterionEntryState = {
      id: crypto.randomUUID(),
      criterionCode: criterion.code,
      sourceAchievementId: null,
      attributes: initialAttrs,
      fileIds: [],
      fileDetails: [],
    };
    onAddEntry(newEntry);
  };

  const handleSelectFromStorage = (ach: StudentAchievement) => {
    const prefilledAttrs: Record<string, unknown> = {};
    const achAttrs = ach.attributes ?? {};

    fields.forEach((f) => {
      if (achAttrs[f.key] !== undefined && achAttrs[f.key] !== null) {
        prefilledAttrs[f.key] = achAttrs[f.key];
      } else if (f.mapsTo && achAttrs[f.mapsTo] !== undefined && achAttrs[f.mapsTo] !== null) {
        prefilledAttrs[f.key] = achAttrs[f.mapsTo];
      } else if (f.key === 'TITLE' || f.key === 'ACHIEVEMENT_TITLE') {
        prefilledAttrs[f.key] = ach.title;
      } else if (f.key === 'ISSUER') {
        prefilledAttrs[f.key] = ach.issuer;
      } else if (f.key === 'ISSUED_DATE') {
        prefilledAttrs[f.key] = ach.issuedDate;
      } else if (f.key === 'NUMERIC_VALUE' && ach.numericValue !== null) {
        prefilledAttrs[f.key] = ach.numericValue;
      } else {
        prefilledAttrs[f.key] = '';
      }
    });

    const fileIds = ach.evidence?.map((e) => e.fileId) ?? [];
    const fileDetails =
      ach.evidence?.map((e) => ({
        fileId: e.fileId,
        originalName: e.originalName,
        sizeBytes: e.sizeBytes,
      })) ?? [];

    const newEntry: CriterionEntryState = {
      id: crypto.randomUUID(),
      criterionCode: criterion.code,
      sourceAchievementId: ach.id,
      sourceAchievementTitle: ach.title,
      attributes: prefilledAttrs,
      fileIds,
      fileDetails,
    };

    onAddEntry(newEntry);
    setShowStorageModal(false);
    notification.success(`Đã lấy thông tin từ thành tích "${ach.title}".`);
  };

  const handleFileUpload = async (entryId: string, file: File) => {
    setUploadingEntryId(entryId);
    try {
      const res = await uploadAchievementAttachment(file);
      const target = entries.find((e) => e.id === entryId);
      if (target) {
        const nextIds = [...target.fileIds, res.id];
        const nextDetails = [
          ...(target.fileDetails ?? []),
          { fileId: res.id, originalName: res.originalName, sizeBytes: res.sizeBytes },
        ];
        onUpdateEntry(entryId, { fileIds: nextIds, fileDetails: nextDetails });
        notification.success(`Đã tải lên tệp: ${res.originalName}`);
      }
    } catch {
      notification.error('Không thể tải lên tệp minh chứng. Vui lòng thử lại.');
    } finally {
      setUploadingEntryId(null);
    }
  };

  const handleRemoveFile = (entryId: string, fileId: string) => {
    const target = entries.find((e) => e.id === entryId);
    if (!target) {
      return;
    }
    const nextIds = target.fileIds.filter((id) => id !== fileId);
    const nextDetails = (target.fileDetails ?? []).filter((d) => d.fileId !== fileId);
    onUpdateEntry(entryId, { fileIds: nextIds, fileDetails: nextDetails });
  };

  const hasValidEntries = entries.length > 0;

  return (
    <div
      className={`rounded-2xl border bg-white transition-all ${
        isExpanded ? 'border-[#002b6b]/40 shadow-xs' : 'border-slate-200'
      }`}
    >
      {/* Header */}
      <div
        onClick={onToggleExpand}
        className="flex cursor-pointer flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <h4 className="font-bold text-sm text-slate-900">{criterion.name}</h4>
          {criterion.isMandatory ? (
            <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
              Bắt buộc
            </span>
          ) : (
            <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              Tùy chọn
            </span>
          )}

          {hasValidEntries ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="size-3.5" /> Đã khai báo {entries.length} mục
            </span>
          ) : criterion.isMandatory ? (
            <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              Chưa có dữ liệu
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {criterion.pointsDescription ? (
            <span className="hidden text-xs text-slate-500 sm:inline-block">
              {criterion.pointsDescription}
            </span>
          ) : null}
          <button
            type="button"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label={isExpanded ? 'Thu gọn' : 'Mở rộng'}
          >
            {isExpanded ? <ChevronUp className="size-5" /> : <ChevronDown className="size-5" />}
          </button>
        </div>
      </div>

      {/* Body */}
      {isExpanded && (
        <div className="border-t border-slate-100 p-4 pt-3 sm:p-6 sm:pt-4 space-y-5">
          {criterion.condition && (
            <p className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
              <strong className="text-slate-700">Điều kiện & Quy định:</strong> {criterion.condition}
            </p>
          )}

          {/* Action buttons (Nhập mới / Lấy từ kho) */}
          {!disabled && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                onClick={handleAddNew}
                size="sm"
                className="h-8.5 bg-[#002b6b] px-3.5 text-xs font-semibold text-white hover:bg-[#1a428a]"
              >
                <Plus className="mr-1.5 size-3.5" /> Nhập mới
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowStorageModal(true)}
                size="sm"
                className="h-8.5 border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <BookOpen className="mr-1.5 size-3.5 text-[#002b6b]" /> Lấy từ kho thành tích
              </Button>
            </div>
          )}

          {/* Entries list */}
          {entries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
              Chưa có mục khai báo nào cho tiêu chí này. Hãy bấm <strong>"Nhập mới"</strong> hoặc{' '}
              <strong>"Lấy từ kho thành tích"</strong> để kê khai minh chứng.
            </div>
          ) : (
            <div className="space-y-4">
              {entries.map((entry, entryIndex) => {
                const entryErrors = errors[entry.id] ?? {};
                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-3xs space-y-4"
                  >
                    {/* Entry bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="grid size-5 place-items-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-950">
                          {entryIndex + 1}
                        </span>
                        <span className="text-xs font-bold text-slate-900">
                          Mục khai báo #{entryIndex + 1}
                        </span>
                        {entry.sourceAchievementId && (
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-200">
                            Kho thành tích ({entry.sourceAchievementTitle || 'Đã liên kết'})
                          </span>
                        )}
                      </div>

                      {!disabled && (
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label="Xóa mục này"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="size-3.5" /> Xóa mục
                        </button>
                      )}
                    </div>

                    {entry.sourceAchievementId && (
                      <p className="text-[11px] text-amber-800 bg-amber-50/50 rounded-lg p-2">
                        Dữ liệu được điền sẵn từ kho. Các chỉnh sửa thuộc về hồ sơ xét tuyển này và không ảnh hưởng đến kho thành tích gốc của bạn.
                      </p>
                    )}

                    {/* Dynamic Inputs */}
                    {fields.length > 0 ? (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {fields.map((field) => (
                          <CriterionFieldRenderer
                            key={field.key}
                            field={field}
                            value={entry.attributes[field.key]}
                            disabled={disabled}
                            error={entryErrors[field.key]}
                            onChange={(val) => {
                              const nextAttrs = { ...entry.attributes, [field.key]: val };
                              onUpdateEntry(entry.id, { attributes: nextAttrs });
                            }}
                          />
                        ))}
                      </div>
                    ) : null}

                    {/* Evidence files */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">
                          Tệp minh chứng đính kèm {submissionMethod === 'ONLINE' ? '(*)' : ''}
                        </span>
                        {submissionMethod === 'ONLINE' && entry.fileIds.length === 0 && (
                          <span className="text-[11px] font-semibold text-rose-600">
                            Cần ít nhất 1 tệp minh chứng khi nộp trực tuyến
                          </span>
                        )}
                      </div>

                      {/* File list */}
                      {entry.fileIds.length > 0 ? (
                        <div className="space-y-1.5">
                          {entry.fileIds.map((fileId) => {
                            const detail = (entry.fileDetails ?? []).find((d) => d.fileId === fileId);
                            const name = detail?.originalName ?? `Tệp minh chứng ${fileId.slice(0, 8)}`;
                            return (
                              <div
                                key={fileId}
                                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                              >
                                <span className="flex items-center gap-2 truncate">
                                  <FileText className="size-3.5 text-blue-700 shrink-0" />
                                  <span className="truncate">{name}</span>
                                </span>
                                {!disabled && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFile(entry.id, fileId)}
                                    className="p-1 text-slate-400 hover:text-rose-600"
                                  >
                                    <X className="size-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      {/* File upload trigger */}
                      {!disabled && (
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#002b6b] hover:border-[#002b6b] hover:bg-blue-50/50">
                          {uploadingEntryId === entry.id ? (
                            <LoaderCircle className="size-3.5 animate-spin" />
                          ) : (
                            <Upload className="size-3.5" />
                          )}
                          Tải lên tệp minh chứng mới
                          <input
                            type="file"
                            disabled={uploadingEntryId === entry.id}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                void handleFileUpload(entry.id, f);
                                e.target.value = '';
                              }
                            }}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal Lấy từ kho thành tích */}
      {showStorageModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Chọn thành tích từ kho của bạn</h3>
                <p className="text-xs text-slate-500">
                  Dữ liệu khớp rõ ràng sẽ được điền sẵn vào form; các trường chưa khớp sẽ giữ trống để bổ sung.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStorageModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {availableAchievements.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Kho thành tích của bạn hiện đang trống. Bạn có thể sử dụng nút "Nhập mới" để kê khai trực tiếp.
                </div>
              ) : (
                availableAchievements.map((ach) => (
                  <div
                    key={ach.id}
                    onClick={() => handleSelectFromStorage(ach)}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5 transition hover:border-[#002b6b] hover:bg-blue-50/40"
                  >
                    <div>
                      <h5 className="font-bold text-xs text-slate-900">{ach.title}</h5>
                      <p className="text-[11px] text-slate-500">
                        {ach.achievementType?.name} · {ach.issuer} ({ach.issuedDate})
                      </p>
                    </div>
                    <Button type="button" size="sm" variant="outline" className="h-7 text-xs font-semibold text-[#002b6b]">
                      Chọn
                    </Button>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end border-t border-slate-100 px-5 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowStorageModal(false)}
                className="text-xs"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

