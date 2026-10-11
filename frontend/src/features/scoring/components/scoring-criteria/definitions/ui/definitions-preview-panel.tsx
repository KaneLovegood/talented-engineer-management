'use client';

import { Check, Copy, Edit2, FileSpreadsheet, FileText, Grid3X3, Info, Layers, Maximize2, Minimize2, ShieldCheck, Sliders, X } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import { CriterionScoringSummary } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-summary';
import type { CriterionTemplateResponse } from '@/features/scoring/types/scoring.types';

import { getCategoryInfo, getFieldTypeLabel, getScopeBadge } from '../lib/definitions-metadata';

export function DefinitionsPreviewPanel({
  template,
  copiedCode,
  canEdit,
  detailLayout,
  onToggleLayout,
  onClose,
  onCopyCode,
  onEdit,
  onDuplicate,
}: {
  template: CriterionTemplateResponse;
  copiedCode: string | null;
  canEdit: boolean;
  detailLayout: 'side' | 'full';
  onToggleLayout: () => void;
  onClose: () => void;
  onCopyCode: (code: string) => void;
  onEdit: (template: CriterionTemplateResponse) => void;
  onDuplicate: (template: CriterionTemplateResponse) => void;
}) {
  const categoryInfo = getCategoryInfo(template.category);
  const scopeBadge = getScopeBadge(template.publicationScope);
  const groups = template.scoring?.groups ?? [];
  const scoringMethods = Array.from(new Set(groups.map((g) => g.method)));
  const inputFields = template.inputSchema ?? [];

  return (
    <div className="flex h-full flex-col">
      <div className="bg-bg flex items-start justify-between border-b border-slate-200 px-6 py-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <div
            className={`grid size-11 shrink-0 place-items-center rounded-xl border ${categoryInfo.badgeClass}`}
          >
            {React.createElement(categoryInfo.icon, {
              className: 'size-5.5',
            })}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-accent truncate text-lg font-bold" title={template.name}>
                {template.name}
              </h2>
              {template.isSystem ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                  <ShieldCheck className="size-3" /> Hệ thống
                </span>
              ) : (
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  Tùy chỉnh
                </span>
              )}
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${scopeBadge.className}`}
              >
                {scopeBadge.label}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{categoryInfo.label}</span>
              <span>•</span>
              <button
                type="button"
                onClick={() => onCopyCode(template.code)}
                className="hover:text-accent inline-flex items-center gap-1 rounded font-mono text-[11px] font-medium text-slate-600 hover:underline"
                title="Nhấn để sao chép mã tiêu chí"
              >
                <code>#{template.code}</code>
                {copiedCode === template.code ? (
                  <Check className="size-3 text-emerald-600" />
                ) : (
                  <Copy className="size-3 text-slate-400" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="ml-2 flex shrink-0 items-center gap-1.5">
          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={() => onEdit(template)}
              className="bg-accent hover:bg-accent-strong h-8 gap-1.5 px-3 text-xs font-semibold text-white shadow-2xs"
            >
              <Edit2 className="size-3.5" /> Sửa
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDuplicate(template)}
            className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            title="Tạo bản sao từ mẫu này"
          >
            <Copy className="size-3.5" />
            <span className="hidden sm:inline">Nhân bản</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onToggleLayout}
            className="h-8 px-2 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
            title={detailLayout === 'side' ? 'Mở rộng tab riêng' : 'Thu nhỏ 2 cột'}
          >
            {detailLayout === 'side' ? (
              <Maximize2 className="size-3.5" />
            ) : (
              <Minimize2 className="size-3.5" />
            )}
          </Button>

          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            title="Đóng chi tiết"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto p-6 text-xs">
        <div>
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-800 uppercase">
            <Sliders className="text-accent size-4" />
            Thông số tính điểm cốt lõi
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50/50 to-white p-3.5 shadow-2xs">
              <span className="block text-[11px] font-semibold text-slate-500">Điểm tối đa</span>
              <span className="text-accent font-mono text-xl font-bold">
                {template.maxScore}đ
              </span>
              <span className="mt-0.5 block text-[10px] text-slate-400">Giới hạn trần</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <span className="block text-[11px] font-semibold text-slate-500">
                Trọng số (Hệ số)
              </span>
              <span className="font-mono text-xl font-bold text-slate-800">
                x{template.weight ?? 1}
              </span>
              <span className="mt-0.5 block text-[10px] text-slate-400">Nhân vào điểm tổng</span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <span className="block text-[11px] font-semibold text-slate-500">Quy định nộp</span>
              <div className="mt-1">
                {template.isMandatory ? (
                  <span className="inline-flex items-center rounded-md bg-rose-50 px-2 py-1 text-xs font-bold text-rose-700">
                    Bắt buộc nộp
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                    Tùy chọn nộp
                  </span>
                )}
              </div>
              <span className="mt-1 block text-[10px] text-slate-400">Yêu cầu hồ sơ</span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-600">
            <span className="font-semibold text-slate-700">Cơ chế áp dụng:</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {scoringMethods.map((m) => (
                <span
                  key={m}
                  className="text-accent inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold"
                >
                  {m === 'TIERS' && <Layers className="size-3" />}
                  {m === 'MATRIX' && <Grid3X3 className="size-3" />}
                  {m === 'LINEAR' && <Sliders className="size-3" />}
                  {m === 'TIERS' && 'Mức điểm cố định'}
                  {m === 'MATRIX' && 'Bảng tra 2 điều kiện'}
                  {m === 'LINEAR' && 'Mức điểm tăng/giảm'}
                </span>
              ))}
              <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5">
                {template.allowMultipleEvidence
                  ? 'Cho phép nộp nhiều minh chứng'
                  : 'Một minh chứng duy nhất'}
              </span>
              {template.facultyCode && (
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5">
                  Khoa: <strong>{template.facultyCode}</strong>
                </span>
              )}
              {template.majorCode && (
                <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5">
                  Ngành: <strong>{template.majorCode}</strong>
                </span>
              )}
            </div>
          </div>
        </div>

        {template.description && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 text-slate-700">
            <div className="flex items-start gap-2.5">
              <Info className="text-accent mt-0.5 size-4 shrink-0" />
              <div>
                <h4 className="text-accent font-bold">Mô tả & Hướng dẫn tiêu chí:</h4>
                <p className="mt-1 leading-relaxed text-slate-700">{template.description}</p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
              <FileText className="text-accent size-4" />
              Các trường dữ liệu sinh viên cần khai báo ({inputFields.length})
            </h3>
            <span className="text-[11px] text-slate-400">
              Dùng làm tham số đầu vào để tính điểm
            </span>
          </div>

          {inputFields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-slate-400 italic">
              Mẫu tiêu chí này chưa cấu hình trường thông tin thu thập nào.
            </div>
          ) : (
            <div className="space-y-2.5">
              {inputFields.map((field, fIdx) => {
                const typeLabel = getFieldTypeLabel(field.type);
                const hasOptions = Array.isArray(field.options) && field.options.length > 0;
                const validation = field.validation;
                const hasValidation =
                  validation &&
                  (validation.min !== undefined ||
                    validation.max !== undefined ||
                    validation.step !== undefined);

                return (
                  <div
                    key={field.key || fIdx}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{field.label}</span>
                          {field.required ? (
                            <span className="rounded-md border border-rose-200/60 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                              Bắt buộc *
                            </span>
                          ) : (
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                              Tùy chọn
                            </span>
                          )}
                        </div>
                        <span className="mt-0.5 inline-block font-mono text-[11px] text-slate-400">
                          Khóa dữ liệu: <code className="text-slate-600">{field.key}</code>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                          {typeLabel} ({field.type})
                        </span>
                      </div>
                    </div>

                    {field.placeholder && (
                      <p className="mt-2 text-[11px] text-slate-500 italic">
                        Gợi ý nhập: &ldquo;{field.placeholder}&rdquo;
                      </p>
                    )}

                    {hasOptions && (
                      <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                        <span className="mb-1.5 block text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          Các lựa chọn hợp lệ ({field.options!.length}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {field.options!.map((opt, oIdx) => (
                            <span
                              key={oIdx}
                              className="text-accent rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold shadow-2xs"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {hasValidation && (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500">
                        {validation.min !== undefined && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Tối thiểu: <strong>{validation.min}</strong>
                          </span>
                        )}
                        {validation.max !== undefined && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Tối đa: <strong>{validation.max}</strong>
                          </span>
                        )}
                        {validation.step !== undefined && (
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Bước nhảy: <strong>{validation.step}</strong>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
              <FileSpreadsheet className="text-accent size-4" />
              Bảng quy tắc tính điểm chi tiết
            </h3>
            <span className="text-[11px] text-slate-400">Tự động khớp điểm theo dữ liệu</span>
          </div>

          <CriterionScoringSummary
            inputSchema={template.inputSchema}
            scoring={template.scoring}
          />
        </div>

        <div className="space-y-1 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 text-[11px] text-slate-500">
          <div className="flex justify-between">
            <span>Mã mẫu (Slug):</span>
            <span className="font-mono font-bold text-slate-700">{template.code}</span>
          </div>
          <div className="flex justify-between">
            <span>Mã ID hệ thống:</span>
            <span className="font-mono text-slate-600">{template.id}</span>
          </div>
          <div className="flex justify-between">
            <span>Loại tiêu chí:</span>
            <span>
              {template.isSystem ? 'Tiêu chí gốc hệ thống' : 'Tiêu chí do người dùng tạo'}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-bg flex items-center justify-between border-t border-slate-200 px-6 py-3.5">
        <span className="text-xs text-slate-500">
          Mã mẫu: <code className="font-mono font-bold text-slate-700">{template.code}</code>
        </span>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDuplicate(template)}
            className="gap-1.5"
          >
            <Copy className="size-3.5" /> Nhân bản
          </Button>
          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={() => onEdit(template)}
              className="bg-accent hover:bg-accent-strong text-white"
            >
              <Edit2 className="mr-1.5 size-3.5" /> Chỉnh sửa mẫu này
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
