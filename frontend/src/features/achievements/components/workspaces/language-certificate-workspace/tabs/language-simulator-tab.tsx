'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Sparkles, TestTube } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  getLanguageCertificateSchemes,
  previewNormalization,
  type PreviewNormalizationResponse,
} from '@/features/achievements/api/language-normalization.api';
import { notifyApiError } from '@/lib/notification';

const inputClass =
  'h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm outline-none focus:border-[#002b6b] focus:ring-3 focus:ring-[#395ca5]/20';

export function LanguageSimulatorTab() {
  const [simSchemeCode, setSimSchemeCode] = useState('IELTS_OVERALL');
  const [simRawValue, setSimRawValue] = useState('6.5');
  const [simFramework, setSimFramework] = useState('CEFR');
  const [simResult, setSimResult] = useState<PreviewNormalizationResponse | null>(null);

  const { data: dbSchemes = [] } = useQuery({
    queryKey: ['language-schemes-all'],
    queryFn: () => getLanguageCertificateSchemes(),
  });

  const simMutation = useMutation({
    mutationFn: (data: { schemeCode: string; value: string | number; targetFramework: string }) =>
      previewNormalization(data),
    onSuccess: (data) => setSimResult(data),
    onError: (err) => notifyApiError(err, { fallback: 'Không thể thực hiện thử nghiệm quy đổi.' }),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Input Panel */}
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <TestTube className="size-5 text-[#002b6b]" />
            Bộ Thử Nghiệm Quy Đổi (Read-only)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Mô phỏng tức thời kết quả chuẩn hóa từ Backend Normalization Engine mà không làm thay
            đổi dữ liệu thật.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Loại chứng chỉ & Thang đo
            </label>
            <select
              value={simSchemeCode}
              onChange={(e) => setSimSchemeCode(e.target.value)}
              className={inputClass}
            >
              {dbSchemes.length === 0 ? (
                <option value="IELTS_OVERALL">IELTS Academic (Overall Band 0 - 9.0)</option>
              ) : (
                dbSchemes.map((s) => {
                  const cleanName = s.name.replace(/\.\./g, ' - ');
                  return (
                    <option key={s.id || s.code} value={s.code}>
                      {cleanName}
                    </option>
                  );
                })
              )}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Khung chuẩn hóa mục tiêu
            </label>
            <select
              value={simFramework}
              onChange={(e) => setSimFramework(e.target.value)}
              className={inputClass}
            >
              <option value="CEFR">Khung chuẩn hóa Châu Âu (CEFR: A1 - C2)</option>
              <option value="VN6">Khung năng lực ngoại ngữ 6 Bậc Việt Nam (Bậc 1 - 6)</option>
              <option value="KSTN_LEVEL">Thang năng lực KSTN (Level 1 - 6)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Giá trị nhập (Điểm hoặc Cấp bậc)
            </label>
            <input
              type="text"
              value={simRawValue}
              onChange={(e) => setSimRawValue(e.target.value)}
              placeholder="Ví dụ: 6.5, 785, N2, HSK 4..."
              className={inputClass}
            />
          </div>

          <Button
            onClick={() =>
              simMutation.mutate({
                schemeCode: simSchemeCode,
                value: simRawValue,
                targetFramework: simFramework,
              })
            }
            disabled={simMutation.isPending}
            className="h-11 w-full bg-[#002b6b] text-xs font-bold text-white shadow-md hover:bg-[#1a428a]"
          >
            <Sparkles className="mr-2 size-4" />
            {simMutation.isPending ? 'Đang tính toán...' : 'Chạy thử nghiệm quy đổi'}
          </Button>
        </div>
      </div>

      {/* Output Panel */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <h3 className="mb-4 text-base font-bold text-slate-900">
            Kết quả từ Normalization Engine
          </h3>

          {simResult ? (
            <div className="space-y-4">
              <div
                className={`rounded-2xl p-6 text-white ${
                  simResult.matched
                    ? 'bg-gradient-to-br from-[#002b6b] to-[#1a428a]'
                    : 'bg-gradient-to-br from-amber-600 to-amber-800'
                }`}
              >
                <span className="block text-xs font-semibold tracking-wider text-slate-200 uppercase">
                  BẬC CHUẨN HÓA ({simResult.normalized?.framework || simFramework})
                </span>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="font-mono text-4xl font-extrabold text-white">
                    {simResult.normalized?.targetLevel || 'UNCLASSIFIED'}
                  </span>
                </div>
                {simResult.normalized?.description && (
                  <p className="mt-2 text-xs text-slate-200">{simResult.normalized.description}</p>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Giá trị đầu vào:</span>
                  <strong className="font-mono text-slate-800">
                    {simResult.rawValue} ({simResult.rawValueType})
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Mã thang đo (Scheme):</span>
                  <strong className="font-mono text-[#002b6b]">{simResult.schemeCode}</strong>
                </div>
                {simResult.normalized && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phiên bản RuleSet:</span>
                    <strong className="font-mono text-slate-800">
                      {simResult.normalized.ruleSetCode} (v{simResult.normalized.ruleSetVersion})
                    </strong>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Trạng thái:</span>
                  <span
                    className={`font-bold ${
                      simResult.matched ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {simResult.matched ? 'Đạt ngưỡng quy đổi' : 'Chưa đạt / Không khớp'}
                  </span>
                </div>
              </div>

              {simResult.allFrameworkResults && simResult.allFrameworkResults.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    Quy đổi chéo đa khung chuẩn
                  </span>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {simResult.allFrameworkResults.map((fr) => (
                      <span
                        key={fr.framework}
                        className="rounded-lg bg-[#edf3ff] px-2.5 py-1 text-xs font-semibold text-[#002b6b]"
                      >
                        {fr.framework}: <strong>{fr.targetLevel}</strong> (Rank {fr.rank})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center text-slate-400">
              <Sparkles className="mx-auto mb-2 size-10 text-slate-300" />
              <p className="text-xs font-medium">
                Nhập thông tin bên trái và nhấn chạy thử nghiệm để kiểm tra kết quả quy đổi.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
