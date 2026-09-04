'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Calculator, RotateCcw, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  getLanguageCertificateSchemes,
  previewNormalization,
  type PreviewNormalizationResponse,
} from '@/features/achievements/api/language-normalization.api';

interface LanguageConversionCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSchemeCode?: string;
  initialFramework?: string;
}

export function LanguageConversionCalculatorModal({
  isOpen,
  onClose,
  initialSchemeCode = '',
  initialFramework = 'CEFR',
}: LanguageConversionCalculatorModalProps) {
  const [schemeCode, setSchemeCode] = useState(initialSchemeCode);
  const [framework, setFramework] = useState(initialFramework);
  const [rawValue, setRawValue] = useState('');
  const [result, setResult] = useState<PreviewNormalizationResponse | null>(null);

  const { data: dbSchemes = [] } = useQuery({
    queryKey: ['language-schemes-all'],
    queryFn: () => getLanguageCertificateSchemes(),
  });

  // Auto-select first scheme if none selected and schemes loaded
  useEffect(() => {
    if (!schemeCode && dbSchemes.length > 0) {
      setSchemeCode(initialSchemeCode || dbSchemes[0].code);
    }
  }, [dbSchemes, schemeCode, initialSchemeCode]);

  const currentScheme = useMemo(() => {
    return dbSchemes.find((s) => s.code === schemeCode) || null;
  }, [dbSchemes, schemeCode]);

  const simMutation = useMutation({
    mutationFn: (data: { schemeCode: string; value: string | number; targetFramework: string }) =>
      previewNormalization(data),
    onSuccess: (data) => setResult(data),
    onError: () => setResult(null),
  });

  // Trigger calculation when inputs change
  useEffect(() => {
    if (isOpen && schemeCode && rawValue.trim()) {
      simMutation.mutate({
        schemeCode,
        value: rawValue.trim(),
        targetFramework: framework,
      });
    } else {
      setResult(null);
    }
  }, [isOpen, schemeCode, framework, rawValue]);

  // Sync initial props
  useEffect(() => {
    if (initialSchemeCode) {
      setSchemeCode(initialSchemeCode);
    }
    if (initialFramework) {
      setFramework(initialFramework);
    }
  }, [initialSchemeCode, initialFramework]);

  // Quick preset presets based on selected scheme
  const quickPresets = useMemo(() => {
    if (!schemeCode) {
      return [];
    }
    if (schemeCode.includes('IELTS')) {
      return ['5.5', '6.0', '6.5', '7.0', '7.5', '8.0'];
    }
    if (schemeCode.includes('TOEIC')) {
      return ['550', '650', '750', '850', '900', '950'];
    }
    if (schemeCode.includes('TOEFL')) {
      return ['60', '72', '80', '95', '100', '110'];
    }
    if (currentScheme?.allowedLevels && currentScheme.allowedLevels.length > 0) {
      return currentScheme.allowedLevels;
    }
    return [];
  }, [schemeCode, currentScheme]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs duration-200"
    >
      <div className="relative flex w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Calculator Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#f7f9fc] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="grid size-8 place-items-center rounded-xl bg-[#002b6b] text-white shadow-xs">
              <Calculator className="size-4" />
            </div>
            <div>
              <h3 className="text-sm leading-tight font-bold text-slate-900">
                Máy tính quy đổi điểm ngoại ngữ
              </h3>
              <p className="text-[10px] text-slate-500">
                Mô phỏng quy đổi sang Bậc chuẩn hóa tương đương
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Calculator Body */}
        <div className="space-y-4 p-5">
          {/* Digital Display Result Screen */}
          <div
            className={`rounded-2xl p-4 transition-all duration-300 ${
              result?.matched
                ? 'bg-gradient-to-br from-[#002b6b] via-[#0f3b82] to-[#1a4b9c] text-white shadow-md'
                : 'bg-gradient-to-br from-slate-800 to-slate-900 text-white'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
              <span>BẬC QUY ĐỔI ({result?.normalized?.framework || framework})</span>
            </div>

            <div className="mt-2 flex items-baseline justify-between">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl font-black tracking-tight text-white">
                  {result?.normalized?.targetLevel || '---'}
                </span>
                {Boolean(result?.normalized?.rank && result.normalized.rank > 0) && (
                  <span className="text-xs font-semibold text-slate-300">
                    (Rank {result?.normalized?.rank} / 6)
                  </span>
                )}
              </div>

              <div className="text-right">
                <span className="block text-[10px] text-slate-300">Đầu vào</span>
                <span className="font-mono text-sm font-bold text-amber-300">
                  {rawValue || '--'}
                </span>
              </div>
            </div>

            {result?.normalized?.description ? (
              <p className="mt-2 border-t border-white/10 pt-1.5 text-[11px] leading-relaxed text-slate-200">
                {result.normalized.description}
              </p>
            ) : !rawValue.trim() ? (
              <p className="mt-2 border-t border-white/10 pt-1.5 text-[11px] text-slate-400">
                Vui lòng nhập điểm hoặc chọn giá trị mẫu bên dưới để quy đổi.
              </p>
            ) : null}

            {/* Cross-framework breakdown mini tag */}
            {result?.allFrameworkResults && result.allFrameworkResults.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2 text-[10px]">
                {result.allFrameworkResults.map((fr) => (
                  <span
                    key={fr.framework}
                    className="rounded-md bg-white/15 px-2 py-0.5 font-medium text-white backdrop-blur-xs"
                  >
                    {fr.framework}: <strong>{fr.targetLevel}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Form Inputs */}
          <div className="space-y-3">
            {/* Scheme Selector */}
            <div>
              <label className="mb-1 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Chứng chỉ & Thang đo
              </label>
              <select
                value={schemeCode}
                onChange={(e) => {
                  setSchemeCode(e.target.value);
                }}
                className="h-9.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 transition outline-none focus:border-[#002b6b] focus:bg-white"
              >
                {dbSchemes.length === 0 ? (
                  <option value="">-- Đang tải danh sách thang đo... --</option>
                ) : (
                  dbSchemes.map((s) => (
                    <option key={s.id || s.code} value={s.code}>
                      {s.name.replace(/\.\./g, ' - ')}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Target Framework Selector */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Khung quy đổi
                </label>
                <select
                  value={framework}
                  onChange={(e) => setFramework(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-[#002b6b] transition outline-none focus:border-[#002b6b] focus:bg-white"
                >
                  <option value="CEFR">CEFR (A1 - C2)</option>
                  <option value="VN6">VN6 (Bậc 1 - 6)</option>
                </select>
              </div>

              {/* Value Input */}
              <div>
                <label className="mb-1 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Giá trị / Cấp bậc
                </label>
                <input
                  type="text"
                  value={rawValue}
                  onChange={(e) => setRawValue(e.target.value)}
                  placeholder="e.g. 6.5, 785, N2..."
                  className="h-9.5 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-bold text-slate-900 transition outline-none focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/10"
                />
              </div>
            </div>

            {/* Quick Presets Chips */}
            {quickPresets.length > 0 && (
              <div>
                <span className="mb-1 block text-[10px] font-semibold text-slate-400">
                  Chọn nhanh giá trị mẫu:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {quickPresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setRawValue(preset)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        rawValue === preset
                          ? 'bg-[#002b6b] text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-[#f7f9fc] px-5 py-3">
          <button
            type="button"
            onClick={() => {
              setRawValue('');
              setResult(null);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="size-3" /> Xóa / Đặt lại
          </button>

          <Button
            size="sm"
            onClick={onClose}
            className="h-8.5 bg-[#002b6b] px-4 text-xs font-bold text-white hover:bg-[#1a428a]"
          >
            Đóng máy tính
          </Button>
        </div>
      </div>
    </div>
  );
}
