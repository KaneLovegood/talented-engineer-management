'use client';

import { AlertTriangle } from 'lucide-react';
import React from 'react';

export interface CriterionSettingsPanelProps {
  hasMaxScoreCap: boolean;
  setHasMaxScoreCap: (cap: boolean) => void;
  maxScore: number;
  setMaxScore: (score: number) => void;
  calculatedTheoreticalMax: number | null;
  weight: number;
  setWeight: (w: number) => void;
  isMandatory: boolean;
  setIsMandatory: (m: boolean) => void;
  allowMultipleEvidence: boolean;
  setAllowMultipleEvidence: (a: boolean) => void;
  disabled?: boolean;
}

export function CriterionSettingsPanel({
  allowMultipleEvidence,
  calculatedTheoreticalMax,
  disabled = false,
  hasMaxScoreCap,
  isMandatory,
  maxScore,
  setAllowMultipleEvidence,
  setHasMaxScoreCap,
  setIsMandatory,
  setMaxScore,
  setWeight,
  weight,
}: CriterionSettingsPanelProps) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Scoring Settings Card */}
      <div className="border-line rounded-xl border bg-white p-6 shadow-2xs">
        <h3 className="text-accent text-base font-bold">Thiết lập điểm số</h3>
        <p className="mt-1 text-xs text-slate-500">
          Quy định cách tính điểm tối đa và hệ số trọng số của tiêu chí này trong bộ tiêu chí.
        </p>

        <div className="mt-5 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-900">
              Phương thức xác định điểm tối đa
            </label>
            <div className="mt-2 space-y-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs transition ${
                  !hasMaxScoreCap ? 'border-accent bg-accent/5' : 'border-line hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="maxScoreMode"
                  checked={!hasMaxScoreCap}
                  disabled={disabled}
                  onChange={() => setHasMaxScoreCap(false)}
                  className="accent-accent mt-0.5 size-4"
                />
                <div>
                  <div className="font-semibold text-slate-900">
                    Tự động tính từ quy tắc điểm
                    {calculatedTheoreticalMax !== null && (
                      <span className="ml-2 font-mono font-semibold text-emerald-700">
                        ({calculatedTheoreticalMax} điểm)
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    Điểm tối đa của tiêu chí sẽ tự động bằng điểm cao nhất có thể đạt được từ các
                    quy tắc có chấm điểm.
                  </div>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs transition ${
                  hasMaxScoreCap ? 'border-accent bg-accent/5' : 'border-line hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="maxScoreMode"
                  checked={hasMaxScoreCap}
                  disabled={disabled}
                  onChange={() => setHasMaxScoreCap(true)}
                  className="accent-accent mt-0.5 size-4"
                />
                <div className="flex-1">
                  <div className="font-semibold text-slate-900">
                    Giới hạn điểm tối đa (Điểm trần)
                  </div>
                  <div className="mt-0.5 text-slate-500">
                    Chỉ định điểm số tối đa cố định. Dù sinh viên đạt điểm quy tắc cao hơn thì hệ
                    thống vẫn lấy mức trần này.
                  </div>

                  {hasMaxScoreCap && (
                    <div className="mt-3 flex items-center gap-3">
                      <span className="text-xs font-medium text-slate-700">Điểm trần:</span>
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        disabled={disabled}
                        value={maxScore}
                        onChange={(e) => setMaxScore(Number(e.target.value))}
                        className="border-line focus:border-accent h-8 w-28 rounded-md border bg-white px-2.5 font-mono text-xs font-semibold text-slate-900 outline-none"
                      />
                      <span className="text-xs text-slate-500">điểm</span>
                    </div>
                  )}
                </div>
              </label>
            </div>
          </div>

          {/* Mismatch Warning */}
          {hasMaxScoreCap &&
            calculatedTheoreticalMax !== null &&
            calculatedTheoreticalMax !== maxScore && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="size-4 shrink-0 text-amber-600" />
                <span>
                  Tổng điểm tối đa từ các quy tắc là{' '}
                  <strong>{calculatedTheoreticalMax} điểm</strong>, khác với điểm trần cấu hình{' '}
                  <strong>{maxScore} điểm</strong>. Điểm trao cho sinh viên sẽ được chốt tại{' '}
                  {maxScore} điểm.
                </span>
              </div>
            )}

          {/* Weight */}
          <div className="border-line border-t pt-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <label className="text-xs font-semibold text-slate-900">
                  Trọng số tiêu chí (Weight)
                </label>
                <p className="mt-0.5 text-xs text-slate-500">
                  Điểm xếp hạng cuối cùng = Điểm tiêu chí × Trọng số. Mặc định là 1.0.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  disabled={disabled}
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="border-line focus:border-accent h-8 w-24 rounded-md border bg-white px-2.5 font-mono text-xs font-semibold text-slate-900 outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Submission Settings Card */}
      <div className="border-line rounded-xl border bg-white p-6 shadow-2xs">
        <h3 className="text-accent text-base font-bold">Quy định nộp hồ sơ</h3>
        <p className="mt-1 text-xs text-slate-500">
          Các yêu cầu bắt buộc và giới hạn nộp minh chứng đối với sinh viên khi ứng tuyển.
        </p>

        <div className="mt-5 space-y-4">
          <label className="border-line flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-3 text-xs transition hover:bg-slate-50">
            <div>
              <div className="font-semibold text-slate-900">Tiêu chí bắt buộc (Mandatory)</div>
              <div className="mt-0.5 text-slate-500">
                Sinh viên bắt buộc phải kê khai và nộp minh chứng cho tiêu chí này để hoàn thành hồ
                sơ.
              </div>
            </div>
            <input
              type="checkbox"
              checked={isMandatory}
              disabled={disabled}
              onChange={(e) => setIsMandatory(e.target.checked)}
              className="accent-accent mt-0.5 size-4"
            />
          </label>

          <label className="border-line flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-3 text-xs transition hover:bg-slate-50">
            <div>
              <div className="font-semibold text-slate-900">
                Cho phép nộp nhiều minh chứng (Multiple Evidence)
              </div>
              <div className="mt-0.5 text-slate-500">
                Cho phép sinh viên đính kèm nhiều tệp minh chứng cho cùng một lần nộp tiêu chí này.
              </div>
            </div>
            <input
              type="checkbox"
              checked={allowMultipleEvidence}
              disabled={disabled}
              onChange={(e) => setAllowMultipleEvidence(e.target.checked)}
              className="accent-accent mt-0.5 size-4"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
