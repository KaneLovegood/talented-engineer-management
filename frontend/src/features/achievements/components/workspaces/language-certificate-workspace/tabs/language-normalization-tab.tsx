'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, Plus, Scale, Send, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  getLanguageCertificateSchemes,
  getLanguageNormalizationRules,
  type MappingIntervalRuleItem,
  saveNormalizationRuleSet,
} from '@/features/achievements/api/language-normalization.api';
import { notification, notifyApiError } from '@/lib/notification';

interface LanguageNormalizationTabProps {
  canManage: boolean;
  onOpenCalculator?: () => void;
}

export function LanguageNormalizationTab({
  canManage,
  onOpenCalculator,
}: LanguageNormalizationTabProps) {
  const queryClient = useQueryClient();

  const [matrixTargetFramework, setMatrixTargetFramework] = useState('CEFR');
  const [selectedSchemeCode, setSelectedSchemeCode] = useState('IELTS_OVERALL');
  const [editableRules, setEditableRules] = useState<MappingIntervalRuleItem[]>([]);
  const [showPublishRuleConfirm, setShowPublishRuleConfirm] = useState(false);

  const { data: dbSchemes = [] } = useQuery({
    queryKey: ['language-schemes-all'],
    queryFn: () => getLanguageCertificateSchemes(),
  });

  const { data: rawRules } = useQuery({
    queryKey: ['normalization-rules', selectedSchemeCode, matrixTargetFramework],
    queryFn: () =>
      getLanguageNormalizationRules(undefined, selectedSchemeCode, matrixTargetFramework),
    enabled: Boolean(selectedSchemeCode),
  });

  const rules = useMemo(() => rawRules ?? [], [rawRules]);

  useEffect(() => {
    if (rawRules && rawRules.length > 0 && rawRules[0]?.rules) {
      setEditableRules(JSON.parse(JSON.stringify(rawRules[0].rules)));
    } else if (rawRules) {
      setEditableRules([]);
    }
  }, [rawRules]);

  const saveRuleMutation = useMutation({
    mutationFn: saveNormalizationRuleSet,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['normalization-rules'] });
      setShowPublishRuleConfirm(false);
      notification.success('Đã công bố phiên bản quy tắc quy đổi mới thành công.');
    },
    onError: (err) => notifyApiError(err, { fallback: 'Không thể công bố quy tắc quy đổi.' }),
  });

  return (
    <div className="space-y-6">
      {/* Framework, Scheme Selectors & Publish Button on 1 Row */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs xl:flex-row xl:items-end">
        <div className="flex flex-1 flex-col items-stretch gap-4 sm:flex-row sm:items-center">
          <div className="max-w-xs flex-1">
            <span className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              KHUNG CHUẨN HÓA MỤC TIÊU
            </span>
            <select
              value={matrixTargetFramework}
              onChange={(e) => setMatrixTargetFramework(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-[#002b6b] transition outline-none focus:border-[#002b6b]"
            >
              <option value="CEFR">Khung Châu Âu (CEFR: A1 - C2)</option>
              <option value="VN6">Khung Ngoại ngữ 6 Bậc Việt Nam (Bậc 1 - 6)</option>
            </select>
          </div>

          <div className="max-w-sm flex-1">
            <span className="mb-1 block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              CHỨNG CHỈ & THANG ĐO ÁP DỤNG
            </span>
            <select
              value={selectedSchemeCode}
              onChange={(e) => setSelectedSchemeCode(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-bold text-slate-800 transition outline-none focus:border-[#002b6b]"
            >
              {dbSchemes.length === 0 ? (
                <option value="IELTS_OVERALL">IELTS (Overall Band 0 - 9.0)</option>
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
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {onOpenCalculator && (
            <Button
              variant="outline"
              onClick={onOpenCalculator}
              className="h-10 border-[#002b6b]/30 bg-[#edf3ff] px-4 text-xs font-bold whitespace-nowrap text-[#002b6b] shadow-2xs hover:bg-[#d9e6ff]"
            >
              <Calculator className="mr-1.5 size-4" /> Thử nghiệm quy đổi
            </Button>
          )}

          {canManage && (
            <Button
              onClick={() => setShowPublishRuleConfirm(true)}
              disabled={saveRuleMutation.isPending}
              className="h-10 shrink-0 bg-[#0b6b3e] px-5 text-xs font-bold whitespace-nowrap text-white shadow-xs hover:bg-[#07522f]"
            >
              <Send className="mr-1.5 size-4" /> Công bố phiên bản quy tắc mới (v
              {(rules[0]?.version ?? 0) + 1})
            </Button>
          )}
        </div>
      </div>

      {/* Rules Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#f8fafc] px-6 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Scale className="size-4.5 text-[#002b6b]" />
              Bảng phân bổ dải điểm & cấp bậc quy đổi tương đương
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Phiên bản đang hoạt động:{' '}
              <strong className="text-[#002b6b]">
                v{rules[0]?.version ?? 1} ({rules[0]?.ruleSetCode ?? 'CEFR_STANDARDS'})
              </strong>
            </p>
          </div>

          {canManage && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEditableRules((prev) => [
                  ...prev,
                  {
                    targetLevel: 'B1',
                    rank: 3,
                    matchType: 'NUMERIC_RANGE',
                    minScore: 0,
                    maxScore: 0,
                    minInclusive: true,
                    maxInclusive: true,
                  },
                ]);
              }}
              className="h-8 border-slate-300 text-xs text-[#002b6b]"
            >
              <Plus className="mr-1 size-3.5" /> Thêm mốc quy đổi
            </Button>
          )}
        </div>

        <div className="overflow-x-auto p-6">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="w-16 pb-3 text-center">Hạng Rank</th>
                <th className="w-28 pb-3">Mức chuẩn ({matrixTargetFramework})</th>
                <th className="w-48 pb-3">Kiểu khớp</th>
                <th className="w-60 pb-3">Điều kiện áp dụng</th>
                <th className="pb-3">Mô tả / Ý nghĩa năng lực</th>
                {canManage && <th className="w-12 pb-3 text-center">Xóa</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {editableRules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Chưa có quy tắc quy đổi nào. Nhấn &ldquo;Thêm mốc quy đổi&rdquo; để thiết lập.
                  </td>
                </tr>
              ) : (
                editableRules.map((rule, idx) => {
                  const matchType =
                    rule.matchType || (rule.minScore !== undefined ? 'NUMERIC_RANGE' : 'LEVEL');

                  return (
                    <tr key={idx} className="transition hover:bg-slate-50/60">
                      <td className="py-3 text-center font-mono font-bold text-[#002b6b]">
                        <input
                          type="number"
                          min="1"
                          max="6"
                          disabled={!canManage}
                          value={rule.rank ?? idx + 1}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditableRules((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, rank: val } : r)),
                            );
                          }}
                          className="mx-auto h-8 w-12 rounded-lg border border-slate-300 px-1 text-center font-mono text-xs font-bold text-[#002b6b]"
                        />
                      </td>

                      <td className="py-3">
                        <input
                          type="text"
                          disabled={!canManage}
                          value={rule.targetLevel}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditableRules((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, targetLevel: val } : r)),
                            );
                          }}
                          placeholder="vd: B2"
                          className="h-8 w-20 rounded-lg border border-slate-300 px-2 text-center text-xs font-bold text-slate-800"
                        />
                      </td>

                      <td className="py-3">
                        <select
                          disabled={!canManage}
                          value={matchType}
                          onChange={(e) => {
                            const newType = e.target.value as any;
                            setEditableRules((prev) =>
                              prev.map((r, i) => {
                                if (i !== idx) {
                                  return r;
                                }
                                if (newType === 'NUMERIC_RANGE') {
                                  return {
                                    ...r,
                                    matchType: 'NUMERIC_RANGE',
                                    matchLevel: undefined,
                                    exactValue: undefined,
                                    minScore: r.minScore ?? 0,
                                    maxScore: r.maxScore ?? 0,
                                  };
                                } else if (newType === 'LEVEL') {
                                  return {
                                    ...r,
                                    matchType: 'LEVEL',
                                    minScore: undefined,
                                    maxScore: undefined,
                                    exactValue: undefined,
                                    matchLevel: r.matchLevel ?? '',
                                  };
                                } else {
                                  return {
                                    ...r,
                                    matchType: 'EXACT_VALUE',
                                    minScore: undefined,
                                    maxScore: undefined,
                                    matchLevel: undefined,
                                    exactValue: r.exactValue ?? '',
                                  };
                                }
                              }),
                            );
                          }}
                          className="h-8 w-44 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 outline-none"
                        >
                          <option value="NUMERIC_RANGE">Dải điểm số (Range)</option>
                          <option value="LEVEL">Cấp bậc chữ (Level)</option>
                          <option value="EXACT_VALUE">Giá trị chính xác (Exact)</option>
                        </select>
                      </td>

                      {/* Adaptive Condition Input: Clean and Perfectly Aligned */}
                      <td className="py-3">
                        {matchType === 'NUMERIC_RANGE' ? (
                          <div className="flex items-center gap-1.5 font-mono">
                            <input
                              type="number"
                              step="any"
                              disabled={!canManage}
                              value={rule.minScore ?? ''}
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : undefined;
                                setEditableRules((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, minScore: val } : r)),
                                );
                              }}
                              placeholder="Min"
                              className="h-8 w-20 rounded-lg border border-slate-300 px-2 text-center font-mono text-xs"
                            />
                            <span className="font-sans font-bold text-slate-400">→</span>
                            <input
                              type="number"
                              step="any"
                              disabled={!canManage}
                              value={rule.maxScore ?? ''}
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : undefined;
                                setEditableRules((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, maxScore: val } : r)),
                                );
                              }}
                              placeholder="Max"
                              className="h-8 w-20 rounded-lg border border-slate-300 px-2 text-center font-mono text-xs"
                            />
                          </div>
                        ) : matchType === 'LEVEL' ? (
                          <input
                            type="text"
                            disabled={!canManage}
                            value={rule.matchLevel ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditableRules((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, matchLevel: val } : r)),
                              );
                            }}
                            placeholder="vd: HSK 4, N2, Bậc 4..."
                            className="h-8 w-48 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-800"
                          />
                        ) : (
                          <input
                            type="text"
                            disabled={!canManage}
                            value={rule.exactValue ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditableRules((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, exactValue: val } : r)),
                              );
                            }}
                            placeholder="vd: Đạt, Miễn thi..."
                            className="h-8 w-48 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-800"
                          />
                        )}
                      </td>

                      <td className="py-3">
                        <input
                          type="text"
                          disabled={!canManage}
                          value={rule.description ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditableRules((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, description: val } : r)),
                            );
                          }}
                          placeholder="Mô tả ý nghĩa năng lực..."
                          className="h-8 w-full rounded-lg border border-slate-300 px-2.5 text-xs"
                        />
                      </td>

                      {canManage && (
                        <td className="py-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setEditableRules((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="mx-auto grid size-7 place-items-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Xóa mốc"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation publish rule */}
      <ConfirmationModal
        isOpen={showPublishRuleConfirm}
        onClose={() => setShowPublishRuleConfirm(false)}
        variant="success"
        title="Xác nhận công bố phiên bản quy tắc quy đổi mới"
        description={`Công bố phiên bản quy tắc mới cho "${selectedSchemeCode}" theo khung ${matrixTargetFramework}?`}
        note="Hệ thống sẽ lưu trữ và đóng băng phiên bản cũ sang trạng thái ARCHIVED để bảo đảm tính toàn vẹn dữ liệu lịch sử của các đợt xét tuyển trước."
        confirmText="Công bố phiên bản mới"
        isLoading={saveRuleMutation.isPending}
        onConfirm={() => {
          saveRuleMutation.mutate({
            schemeCode: selectedSchemeCode,
            targetFramework: matrixTargetFramework,
            rules: editableRules,
            publishNewVersion: true,
          });
        }}
      />
    </div>
  );
}
