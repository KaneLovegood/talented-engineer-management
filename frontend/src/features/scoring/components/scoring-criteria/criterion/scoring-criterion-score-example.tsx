'use client';

import { AlertCircle, Calculator, HelpCircle, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import { scoreAchievement } from '@/features/scoring/utils/criterion-scoring';

const fieldClass =
  'h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs outline-none transition focus:border-[#002b6b] focus:ring-2 focus:ring-[#395ca5]/20';

export function ScoringCriterionScoreExampleDialog({
  criterion,
  onClose,
}: {
  criterion: EvaluationCriterion;
  onClose: () => void;
}) {
  const fields = criterion.inputSchema ?? [];

  // Form simulation values
  const [formValues, setFormValues] = useState<Record<string, unknown>>(() => {
    const initial: Record<string, unknown> = {};
    fields.forEach((f) => {
      if (f.type === 'select' && f.options?.[0]) {
        initial[f.key] = f.options[0];
      } else {
        initial[f.key] = '';
      }
    });
    return initial;
  });

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  const handleChange = (key: string, value: unknown) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
  };

  // Run simulation engine
  const simulationResult = useMemo(() => {
    return scoreAchievement(criterion, {
      achievementSnapshot: { attributes: formValues },
    });
  }, [criterion, formValues]);

  const weight = criterion.weight ?? 1;
  const finalScore = Math.round(simulationResult.raw * weight * 10_000) / 10_000;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulation-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs" onClick={onClose} />

      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#c4c6d2] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#d9e2ff] text-[#002b6b]">
              <Calculator className="size-5" />
            </span>
            <div>
              <h2
                id="simulation-title"
                className="font-[family-name:var(--font-hanken)] text-base font-bold text-[#191c1e]"
              >
                Mô phỏng tính điểm: {criterion.name}
              </h2>
              <p className="text-xs text-[#62656f]">
                Nhập thử dữ liệu để kiểm tra công thức tính điểm và điều kiện loại trừ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Inputs Section */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-[#62656f] uppercase">
              Dữ liệu thử nghiệm
            </h3>

            {fields.length === 0 ? (
              <p className="text-xs text-slate-500 italic">
                Tiêu chí này chưa có trường thông tin nào.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <label className="flex items-center justify-between text-xs font-medium text-[#191c1e]">
                      <span>{f.label}</span>
                      <span className="font-mono text-[10px] text-slate-400">({f.type})</span>
                    </label>

                    {f.type === 'select' ? (
                      <select
                        value={String(formValues[f.key] ?? '')}
                        onChange={(e) => handleChange(f.key, e.target.value)}
                        className={fieldClass}
                      >
                        <option value="">-- Chưa chọn --</option>
                        {(f.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : f.type === 'number' ? (
                      <input
                        type="number"
                        step={f.validation?.step ?? 'any'}
                        value={formValues[f.key] !== undefined ? String(formValues[f.key]) : ''}
                        onChange={(e) =>
                          handleChange(f.key, e.target.value !== '' ? Number(e.target.value) : '')
                        }
                        placeholder={f.placeholder ?? 'Nhập số...'}
                        className={fieldClass}
                      />
                    ) : (
                      <input
                        type="text"
                        value={String(formValues[f.key] ?? '')}
                        onChange={(e) => handleChange(f.key, e.target.value)}
                        placeholder={f.placeholder ?? 'Nhập giá trị...'}
                        className={fieldClass}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Results Section */}
          <div className="space-y-3 rounded-xl border border-[#c4c6d2]/80 bg-[#f8fafc] p-4 text-xs">
            <h3 className="border-b border-[#e2e8f0] pb-2 font-bold text-[#002b6b]">
              Kết quả tính điểm tự động
            </h3>

            {/* Disqualified Alert */}
            {simulationResult.disqualified && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-800">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <div className="font-bold">Hồ sơ bị loại (Disqualified)</div>
                  <p className="mt-0.5 text-[11px]">
                    Dữ liệu nhập vào không khớp với quy tắc bắt buộc của nhóm có cờ loại trực tiếp.
                  </p>
                </div>
              </div>
            )}

            {/* Fallback Notice */}
            {simulationResult.fellBack && !simulationResult.disqualified && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
                <HelpCircle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <div className="font-bold">Áp dụng điểm mặc định (Fallback)</div>
                  <p className="mt-0.5 text-[11px]">
                    Dữ liệu không khớp nhóm quy tắc nào, tiêu chí nhận điểm mặc định:{' '}
                    {criterion.fallbackScore}đ.
                  </p>
                </div>
              </div>
            )}

            {/* Step-by-step summary */}
            <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-4">
              <div className="rounded-lg border border-[#e2e8f0] bg-white p-2.5 text-center">
                <div className="text-[10px] font-semibold text-[#62656f] uppercase">
                  Điểm thô (Raw)
                </div>
                <div className="text-base font-bold text-[#191c1e]">{simulationResult.raw} đ</div>
              </div>

              <div className="rounded-lg border border-[#e2e8f0] bg-white p-2.5 text-center">
                <div className="text-[10px] font-semibold text-[#62656f] uppercase">
                  Điểm trần (Max)
                </div>
                <div className="text-base font-bold text-[#191c1e]">{criterion.maxScore} đ</div>
              </div>

              <div className="rounded-lg border border-[#e2e8f0] bg-white p-2.5 text-center">
                <div className="text-[10px] font-semibold text-[#62656f] uppercase">Trọng số</div>
                <div className="text-base font-bold text-[#191c1e]">&times;{weight}</div>
              </div>

              <div className="rounded-lg bg-[#002b6b] p-2.5 text-center text-white">
                <div className="text-[10px] font-semibold text-slate-200 uppercase">
                  Điểm cuối cùng
                </div>
                <div className="text-base font-bold text-white">{finalScore} đ</div>
              </div>
            </div>

            {/* Details per group */}
            {simulationResult.details.length > 0 && (
              <div className="space-y-1.5 pt-2">
                <div className="text-[11px] font-bold text-[#62656f] uppercase">
                  Chi tiết khớp từng nhóm:
                </div>
                {simulationResult.details.map((dt, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded border border-[#e2e8f0] bg-white px-3 py-1.5 text-[11px]"
                  >
                    <span>
                      Trường{' '}
                      <strong>
                        {fields.find((f) => f.key === dt.fieldKey)?.label ?? String(dt.fieldKey)}
                      </strong>
                      : nhận diện &quot;{String(dt.recognizedValue ?? 'Trống')}&quot;
                    </span>
                    <strong className="text-[#002b6b]">
                      {dt.score !== undefined ? `${dt.score} đ` : 'Chưa có điểm'}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#e2e8f0] bg-[#f8fafc] px-6 py-3">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </div>
  );
}
