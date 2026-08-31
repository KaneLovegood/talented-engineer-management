'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Calculator,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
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
  initialSchemeCode = 'IELTS_OVERALL',
  initialFramework = 'CEFR',
}: LanguageConversionCalculatorModalProps) {
  const [schemeCode, setSchemeCode] = useState(initialSchemeCode);
  const [framework, setFramework] = useState(initialFramework);
  const [rawValue, setRawValue] = useState('6.5');
  const [result, setResult] = useState<PreviewNormalizationResponse | null>(null);

  const { data: dbSchemes = [] } = useQuery({
    queryKey: ['language-schemes-all'],
    queryFn: () => getLanguageCertificateSchemes(),
  });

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
    if (isOpen && schemeCode && rawValue) {
      simMutation.mutate({
        schemeCode,
        value: rawValue,
        targetFramework: framework,
      });
    }
  }, [isOpen, schemeCode, framework, rawValue]);

  // Sync initial props
  useEffect(() => {
    if (initialSchemeCode) setSchemeCode(initialSchemeCode);
    if (initialFramework) setFramework(initialFramework);
  }, [initialSchemeCode, initialFramework]);

  // Quick preset presets based on selected scheme
  const quickPresets = useMemo(() => {
    if (schemeCode.includes('IELTS')) return ['5.5', '6.0', '6.5', '7.0', '7.5', '8.0'];
    if (schemeCode.includes('TOEIC')) return ['550', '650', '750', '850', '900', '950'];
    if (schemeCode.includes('TOEFL')) return ['60', '72', '80', '95', '100', '110'];
    if (currentScheme?.allowedLevels && currentScheme.allowedLevels.length > 0) {
      return currentScheme.allowedLevels;
    }
    return [];
  }, [schemeCode, currentScheme]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative flex w-full max-w-md flex-col rounded-3xl bg-white shadow-2xl overflow-hidden border border-slate-200">
        {/* Calculator Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-[#f7f9fc] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="grid size-8 place-items-center rounded-xl bg-[#002b6b] text-white shadow-xs">
              <Calculator className="size-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 leading-tight">
                Máy tính quy đổi điểm ngoại ngữ
              </h3>
              <p className="text-[10px] text-slate-500">Mô phỏng tức thời chuẩn hóa Bậc ngoại ngữ</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Calculator Body */}
        <div className="p-5 space-y-4">
          {/* Digital Display Result Screen */}
          <div
            className={`rounded-2xl p-4 transition-all duration-300 ${
              result?.matched
                ? 'bg-gradient-to-br from-[#002b6b] via-[#0f3b82] to-[#1a4b9c] text-white shadow-md'
                : 'bg-gradient-to-br from-slate-800 to-slate-900 text-white'
            }`}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase text-slate-300">
              <span>BẬC QUY ĐỔI ({result?.normalized?.framework || framework})</span>
              {result?.matched && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
                  <CheckCircle2 className="size-3" /> Đạt chuẩn
                </span>
              )}
            </div>

            <div className="mt-2 flex items-baseline justify-between">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-3xl font-black tracking-tight text-white">
                  {result?.normalized?.targetLevel || '---'}
                </span>
                {result?.normalized?.rank && (
                  <span className="text-xs font-semibold text-slate-300">
                    (Rank {result.normalized.rank} / 6)
                  </span>
                )}
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-300 block">Đầu vào</span>
                <span className="font-mono text-sm font-bold text-amber-300">
                  {rawValue || '--'}
                </span>
              </div>
            </div>

            {result?.normalized?.description && (
              <p className="mt-2 text-[11px] text-slate-200 border-t border-white/10 pt-1.5 leading-relaxed">
                {result.normalized.description}
              </p>
            )}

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
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Chứng chỉ & Thang đo
              </label>
              <select
                value={schemeCode}
                onChange={(e) => {
                  setSchemeCode(e.target.value);
                  // Auto pick sensible initial value for newly selected scheme
                  if (e.target.value.includes('IELTS')) setRawValue('6.5');
                  else if (e.target.value.includes('TOEIC')) setRawValue('785');
                  else if (e.target.value.includes('TOEFL')) setRawValue('80');
                  else if (e.target.value.includes('HSK')) setRawValue('HSK 4');
                  else if (e.target.value.includes('JLPT')) setRawValue('N2');
                  else if (e.target.value.includes('TOPIK')) setRawValue('TOPIK 4');
                  else if (e.target.value.includes('VSTEP')) setRawValue('Bậc 4 (B2)');
                }}
                className="h-9.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 outline-none transition focus:border-[#002b6b] focus:bg-white"
              >
                {dbSchemes.length === 0 ? (
                  <option value="IELTS_OVERALL">IELTS Academic (0 - 9.0)</option>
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
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Khung quy đổi
                </label>
                <select
                  value={framework}
                  onChange={(e) => setFramework(e.target.value)}
                  className="h-9.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-[#002b6b] outline-none transition focus:border-[#002b6b] focus:bg-white"
                >
                  <option value="CEFR">CEFR (A1 - C2)</option>
                  <option value="VN6">VN6 (Bậc 1 - 6)</option>
                </select>
              </div>

              {/* Value Input */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Giá trị / Cấp bậc
                </label>
                <input
                  type="text"
                  value={rawValue}
                  onChange={(e) => setRawValue(e.target.value)}
                  placeholder="e.g. 6.5, 785, N2..."
                  className="h-9.5 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-bold text-slate-900 outline-none transition focus:border-[#002b6b] focus:ring-2 focus:ring-[#002b6b]/10"
                />
              </div>
            </div>

            {/* Quick Presets Chips */}
            {quickPresets.length > 0 && (
              <div>
                <span className="text-[10px] font-semibold text-slate-400 block mb-1">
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
              setRawValue('6.5');
              setSchemeCode('IELTS_OVERALL');
              setFramework('CEFR');
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
          >
            <RotateCcw className="size-3" /> Đặt lại mặc định
          </button>

          <Button
            size="sm"
            onClick={onClose}
            className="h-8.5 px-4 text-xs font-bold bg-[#002b6b] hover:bg-[#1a428a] text-white"
          >
            Đóng máy tính
          </Button>
        </div>
      </div>
    </div>
  );
}
