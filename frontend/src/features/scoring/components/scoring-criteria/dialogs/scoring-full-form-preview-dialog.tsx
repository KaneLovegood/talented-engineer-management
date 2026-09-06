'use client';

import {
  FileCheck2,
  Info,
  Layers,
  Upload,
  User,
  X,
} from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { EvaluationCriterion, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { CriterionFieldRenderer } from '../criterion/criterion-field-renderer';

export function ScoringFullFormPreviewDialog({
  criteria,
  onClose,
  ruleSet,
  versionCode,
}: {
  criteria: EvaluationCriterion[];
  onClose: () => void;
  ruleSet: ScoringRuleSet | null;
  versionCode?: string;
}) {
  const [testFormValues, setTestFormValues] = useState<Record<string, Record<string, unknown>>>({});

  const handleFieldChange = (criterionCode: string, fieldKey: string, val: unknown) => {
    setTestFormValues((prev) => ({
      ...prev,
      [criterionCode]: {
        ...(prev[criterionCode] ?? {}),
        [fieldKey]: val,
      },
    }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-full-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-[#c4c6d2] bg-white shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-[#e0e3e6] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-[#e9efff] text-[#002b6b]">
              <FileCheck2 className="size-5" />
            </div>
            <div>
              <h3 id="preview-full-form-title" className="text-base font-bold text-[#191c1e]">
                Xem trước form đăng ký xét tuyển sinh viên
              </h3>
              <p className="text-xs text-[#62656f]">
                {ruleSet?.name ?? 'Bộ tiêu chí'} · Phiên bản: {versionCode ?? 'Nháp'} · {criteria.length} tiêu chí
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid size-8 place-items-center rounded-lg hover:bg-[#eceef1]"
          >
            <X className="size-5 text-[#434651]" />
          </button>
        </header>

        {/* Notice Banner */}
        <div className="flex items-center gap-2 border-b border-blue-100 bg-blue-50/80 px-6 py-2.5 text-xs text-blue-900">
          <Info className="size-4 shrink-0 text-[#002b6b]" />
          <span>
            <strong>Chế độ xem trước toàn bộ biểu mẫu:</strong> Đây là giao diện sinh viên sẽ nhìn thấy và khai báo khi đăng ký vào đợt xét tuyển áp dụng phiên bản bộ tiêu chí này.
          </span>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* SECTION 1: Mock Phụ lục 1 - Thông tin sinh viên */}
          <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-5">
            <div className="flex items-center gap-2 border-b border-[#e0e3e6] pb-3 text-sm font-bold text-[#191c1e]">
              <User className="size-4 text-[#002b6b]" />
              Phần I: Đơn xin xét tuyển & Thông tin cá nhân (Phụ lục 1)
            </div>
            <p className="mt-1 text-xs text-[#62656f]">
              Thông tin hành chính sẽ được tự động điền sẵn từ hồ sơ sinh viên trong hệ thống KSTN.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-[#e0e3e6] bg-white p-2.5">
                <span className="block text-[10px] font-bold text-[#747782] uppercase">Họ và tên</span>
                <span className="font-semibold text-[#191c1e]">Nguyễn Văn A (Mẫu)</span>
              </div>
              <div className="rounded-lg border border-[#e0e3e6] bg-white p-2.5">
                <span className="block text-[10px] font-bold text-[#747782] uppercase">MSSV</span>
                <span className="font-semibold text-[#191c1e]">20220001</span>
              </div>
              <div className="rounded-lg border border-[#e0e3e6] bg-white p-2.5">
                <span className="block text-[10px] font-bold text-[#747782] uppercase">Lớp & Khóa</span>
                <span className="font-semibold text-[#191c1e]">DHKTPM18A · K18</span>
              </div>
            </div>
          </div>

          {/* SECTION 2: Toàn bộ tiêu chí theo thứ tự */}
          <div className="space-y-6">
            <div className="flex items-center gap-2 border-b border-[#e0e3e6] pb-3 text-sm font-bold text-[#191c1e]">
              <Layers className="size-4 text-[#002b6b]" />
              Phần II: Khai báo theo tiêu chí ({criteria.length} tiêu chí)
            </div>

            {criteria.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#c4c6d2] p-8 text-center text-xs text-[#62656f]">
                Phiên bản chưa có tiêu chí nào được định nghĩa.
              </div>
            ) : (
              <div className="space-y-6">
                {criteria.map((crit, idx) => {
                  const fields = crit.inputSchema ?? [];
                  const critValues = testFormValues[crit.code] ?? {};

                  return (
                    <div
                      key={crit.id || crit.code}
                      className="rounded-xl border border-[#c4c6d2] bg-white p-5 shadow-3xs space-y-4"
                    >
                      {/* Criterion Header */}
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0f2f5] pb-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="grid size-6 place-items-center rounded-full bg-[#002b6b] text-xs font-bold text-white">
                              {idx + 1}
                            </span>
                            <h4 className="font-bold text-sm text-[#191c1e]">{crit.name}</h4>
                            {crit.isMandatory ? (
                              <span className="rounded bg-[#ffdad6] px-2 py-0.5 text-[11px] font-bold text-[#93000a]">
                                Tiêu chí bắt buộc
                              </span>
                            ) : (
                              <span className="rounded bg-[#f2f4f7] px-2 py-0.5 text-[11px] font-medium text-[#434651]">
                                Tiêu chí tự chọn
                              </span>
                            )}
                          </div>
                          {crit.description ? (
                            <p className="mt-1 text-xs text-[#62656f] pl-8 leading-relaxed">
                              {crit.description}
                            </p>
                          ) : null}
                        </div>

                        <div className="text-right">
                          <span className="rounded-lg bg-[#e9efff] px-2.5 py-1 text-xs font-bold text-[#002b6b]">
                            Điểm tối đa: {crit.maxScore ?? 0}đ
                          </span>
                        </div>
                      </div>

                      {/* Criterion Fields */}
                      {fields.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#e0e3e6] bg-[#f7f9fc] p-4 text-center text-xs text-[#747782]">
                          Không có trường thu thập dữ liệu riêng cho tiêu chí này.
                        </div>
                      ) : (
                        <div className="grid gap-4 sm:grid-cols-2">
                          {fields.map((field) => (
                            <CriterionFieldRenderer
                              key={field.key}
                              field={field}
                              value={critValues[field.key]}
                              onChange={(val) => handleFieldChange(crit.code, field.key, val)}
                              showScoringBadge
                            />
                          ))}
                        </div>
                      )}

                      {/* Mock Evidence Upload Area */}
                      <div className="rounded-lg border border-dashed border-[#c4c6d2] bg-[#f7f9fc] p-4 text-center">
                        <Upload className="mx-auto size-6 text-[#395ca5]" />
                        <p className="mt-1 text-xs font-semibold text-[#002b6b]">
                          Khu vực đính kèm minh chứng cho {crit.name}
                        </p>
                        <p className="text-[11px] text-[#747782]">
                          Sinh viên tải tệp PDF hoặc ảnh chụp chứng minh tại đây
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION 3: Cam kết */}
          <div className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4 text-xs text-[#434651]">
            <label className="flex items-start gap-2.5">
              <input type="checkbox" defaultChecked disabled className="mt-0.5 size-4 rounded" />
              <span>
                <strong>Cam kết tính trung thực:</strong> Tôi cam đoan các thông tin kê khai và minh chứng đính kèm trong hồ sơ là hoàn toàn chính xác.
              </span>
            </label>
          </div>
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-end border-t border-[#e0e3e6] px-6 py-4">
          <Button
            type="button"
            onClick={onClose}
            className="h-9 bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a]"
          >
            Đóng xem trước
          </Button>
        </footer>
      </div>
    </div>
  );
}

