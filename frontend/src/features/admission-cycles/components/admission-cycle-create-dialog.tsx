'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CalendarPlus, Info, LoaderCircle, Users, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  admissionCycleErrorMessage,
  createAdmissionCycle,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  cycleCreationOptionsQueryOptions,
  cycleRosterPreviewQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleType,
  type CreateAdmissionCycleInput,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

interface AdmissionCycleCreateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (cycleId: string) => void;
}

const CYCLE_TYPE_HINTS: Record<AdmissionCycleType, string> = {
  ADMISSION: 'Sinh viên tự đăng ký hồ sơ. Sinh viên đạt sẽ được ghi nhận và xếp lớp.',
  COMPLETION:
    'Toàn bộ sinh viên đang học của chương trình được đưa vào danh sách. Sinh viên đạt chuyển sang trạng thái hoàn thành.',
  PROMOTION:
    'Toàn bộ sinh viên đang học của chương trình được đưa vào danh sách. Sinh viên đạt tiếp tục học, không đổi lớp hay khóa.',
};

function getDefaultAcademicYear(): string {
  const year = new Date().getFullYear();
  return `${year}-${year + 1}`;
}

function toLocalDatetimeString(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const yyyy = date.getFullYear();
  const MM = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${yyyy}-${MM}-${dd}T${hh}:${mm}`;
}

export function AdmissionCycleCreateDialog({
  isOpen,
  onClose,
  onCreated,
}: AdmissionCycleCreateDialogProps) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<AdmissionCycleType>('ADMISSION');
  const [academicYear, setAcademicYear] = useState(getDefaultAcademicYear);
  const { data: options = [], isLoading: isLoadingOptions } = useQuery(
    cycleCreationOptionsQueryOptions({ academicYear, type }, isOpen),
  );

  const [programId, setProgramId] = useState('');
  const [scoringRuleSetVersionId, setScoringRuleSetVersionId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [eligibleUniversityYear, setEligibleUniversityYear] = useState(1);
  const [quota, setQuota] = useState<string>('');
  const [minimumRequiredScore, setMinimumRequiredScore] = useState<string>('');
  const [allowPaperSubmission, setAllowPaperSubmission] = useState(true);

  // Default dates: start now, end in 14 days, review 14 to 28 days
  const [applicationStartAt, setApplicationStartAt] = useState(() =>
    toLocalDatetimeString(new Date()),
  );
  const [applicationEndAt, setApplicationEndAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toLocalDatetimeString(d);
  });
  const [reviewStartAt, setReviewStartAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toLocalDatetimeString(d);
  });
  const [reviewEndAt, setReviewEndAt] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 28);
    return toLocalDatetimeString(d);
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedProgram = options.find((opt) => opt.id === programId);
  const availableVersions = selectedProgram?.scoringRuleSetVersions ?? [];
  const nextRoundNumber = selectedProgram?.nextRoundNumber ?? 1;
  const isSupplementaryRound = nextRoundNumber > 1;
  const isRosterCycle = isRosterCycleType(type);

  const rosterQuery = useQuery(
    cycleRosterPreviewQueryOptions(programId, isOpen && isRosterCycle && Boolean(programId)),
  );
  const rosterEntries = rosterQuery.data ?? [];

  // Keep the criteria choice valid: the option list changes with program and type.
  useEffect(() => {
    if (!availableVersions.some((version) => version.id === scoringRuleSetVersionId)) {
      setScoringRuleSetVersionId(availableVersions[0]?.id ?? '');
    }
  }, [availableVersions, scoringRuleSetVersionId]);

  useEffect(() => {
    if (selectedProgram && !name) {
      setName(
        `${REVIEW_CYCLE_TYPE_LABELS[type]} ${selectedProgram.name} - Năm học ${academicYear} (Đợt ${nextRoundNumber})`,
      );
    }
  }, [selectedProgram, academicYear, name, nextRoundNumber, type]);

  const createMutation = useMutation({
    mutationFn: createAdmissionCycle,
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã tạo đợt xét duyệt thành công.');
      onClose();
      onCreated?.(created.id);
    },
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
  });

  if (!isOpen) {
    return null;
  }

  function handleTypeChange(nextType: AdmissionCycleType) {
    setType(nextType);
    // Criteria are scoped by cycle type, so a stale selection must not survive.
    setScoringRuleSetVersionId('');
    setName('');
    setErrorMessage(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!programId) {
      setErrorMessage('Vui lòng chọn chương trình học.');
      return;
    }
    if (!scoringRuleSetVersionId) {
      setErrorMessage('Vui lòng chọn bộ tiêu chí phù hợp với loại đợt xét duyệt.');
      return;
    }
    if (!name.trim()) {
      setErrorMessage('Vui lòng nhập tên đợt xét duyệt.');
      return;
    }
    if (!/^\d{4}-\d{4}$/.test(academicYear.trim())) {
      setErrorMessage('Năm học phải theo định dạng YYYY-YYYY (ví dụ 2025-2026).');
      return;
    }

    const appStart = new Date(applicationStartAt).getTime();
    const appEnd = new Date(applicationEndAt).getTime();
    const revStart = new Date(reviewStartAt).getTime();
    const revEnd = new Date(reviewEndAt).getTime();

    if (isNaN(appStart) || isNaN(appEnd) || isNaN(revStart) || isNaN(revEnd)) {
      setErrorMessage('Vui lòng kiểm tra lại khung thời gian.');
      return;
    }
    if (appStart >= appEnd) {
      setErrorMessage('Thời gian bắt đầu nhận hồ sơ phải trước thời gian kết thúc.');
      return;
    }
    if (appEnd > revStart) {
      setErrorMessage(
        'Thời gian kết thúc nhận hồ sơ phải trước hoặc bằng thời gian bắt đầu xét duyệt.',
      );
      return;
    }
    if (revStart > revEnd) {
      setErrorMessage(
        'Thời gian bắt đầu xét duyệt phải trước hoặc bằng thời gian kết thúc xét duyệt.',
      );
      return;
    }

    const payload: CreateAdmissionCycleInput = {
      academicYear: academicYear.trim(),
      allowPaperSubmission,
      applicationEndAt: new Date(applicationEndAt).toISOString(),
      applicationStartAt: new Date(applicationStartAt).toISOString(),
      description: description.trim() || undefined,
      minimumRequiredScore: minimumRequiredScore ? Number(minimumRequiredScore) : undefined,
      name: name.trim(),
      programId,
      reviewEndAt: new Date(reviewEndAt).toISOString(),
      reviewStartAt: new Date(reviewStartAt).toISOString(),
      scoringRuleSetVersionId,
      type,
      // Intake quota and university year only apply to admission cycles; the
      // roster of a promotion/completion cycle is the whole active class list.
      ...(isRosterCycle
        ? {}
        : {
            eligibleUniversityYear: Number(eligibleUniversityYear) || 1,
            quota: quota ? Number(quota) : undefined,
          }),
    };

    createMutation.mutate(payload);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-cycle-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <section
        onClick={(e) => e.stopPropagation()}
        className="animate-in zoom-in-95 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e0e3e6] bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#e9efff] text-[#002b6b]">
              <CalendarPlus className="size-5" />
            </span>
            <div>
              <h2 id="create-cycle-title" className="text-lg font-bold text-[#191c1e]">
                Tạo đợt xét duyệt
              </h2>
              <p className="text-xs text-[#434651]">
                Chọn loại đợt, chương trình, bộ tiêu chí và khung thời gian xét duyệt hồ sơ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Cycle type */}
          <div>
            <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-type">
              LOẠI ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
            </label>
            <select
              id="cycle-type"
              value={type}
              onChange={(e) => handleTypeChange(e.target.value as AdmissionCycleType)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            >
              {(Object.keys(REVIEW_CYCLE_TYPE_LABELS) as AdmissionCycleType[]).map((value) => (
                <option key={value} value={value}>
                  {REVIEW_CYCLE_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-[#747782]">{CYCLE_TYPE_HINTS[type]}</p>
          </div>

          {/* Program & Academic Year */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-program">
                CHƯƠNG TRÌNH HỌC <span className="text-rose-600">*</span>
              </label>
              <select
                id="cycle-program"
                value={programId}
                onChange={(e) => {
                  setProgramId(e.target.value);
                  setScoringRuleSetVersionId('');
                  setName('');
                }}
                disabled={isLoadingOptions}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
              >
                <option value="">-- Chọn chương trình trong phạm vi quản lý --</option>
                {options.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name} ({opt.entryCohortCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-year">
                NĂM HỌC <span className="text-rose-600">*</span>
              </label>
              <input
                id="cycle-year"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="2025-2026"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
              />
            </div>
          </div>

          {/* Round number notice */}
          {selectedProgram && (
            <div
              className={`flex items-start gap-2.5 rounded-xl p-3 text-xs leading-relaxed ${
                isSupplementaryRound
                  ? 'border border-amber-200 bg-amber-50 text-amber-900'
                  : 'border border-blue-200 bg-blue-50 text-blue-900'
              }`}
            >
              <Info className="mt-0.5 size-4 shrink-0" />
              <div>
                <span className="font-bold">Đợt số {nextRoundNumber}: </span>
                {isSupplementaryRound
                  ? `Đây là đợt ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} bổ sung (Đợt ${nextRoundNumber}) cho chương trình ${selectedProgram.name} trong năm học ${academicYear}.`
                  : `Đợt ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đầu tiên (Đợt 1) cho chương trình ${selectedProgram.name} trong năm học ${academicYear}.`}
              </div>
            </div>
          )}

          {/* Scoring Version */}
          <div>
            <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-criteria">
              BỘ TIÊU CHÍ ÁP DỤNG (ĐÃ CÔNG BỐ) <span className="text-rose-600">*</span>
            </label>
            <select
              id="cycle-criteria"
              value={scoringRuleSetVersionId}
              onChange={(e) => setScoringRuleSetVersionId(e.target.value)}
              disabled={!selectedProgram || availableVersions.length === 0}
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            >
              {!selectedProgram && <option value="">-- Vui lòng chọn chương trình trước --</option>}
              {selectedProgram && availableVersions.length === 0 && (
                <option value="">
                  Chưa có bộ tiêu chí {REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đã công bố cho
                  chương trình này
                </option>
              )}
              {availableVersions.map((version) => (
                <option key={version.id} value={version.id}>
                  {version.name} · Phiên bản v{version.versionNumber} · {version.criterionCount}{' '}
                  tiêu chí
                </option>
              ))}
            </select>
            {selectedProgram && availableVersions.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-700">
                Bộ tiêu chí phải được công bố, đúng loại &quot;
                {REVIEW_CYCLE_TYPE_LABELS[type]}&quot; và thuộc khóa{' '}
                {selectedProgram.entryCohortCode} cùng phạm vi áp dụng của chương trình.
              </p>
            )}
          </div>

          {/* Mandatory roster preview */}
          {isRosterCycle && selectedProgram && (
            <div className="rounded-xl border border-[#d2e1ff] bg-[#f4f7ff] p-3.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[#002b6b]">
                <Users className="size-4" />
                Danh sách sinh viên được xét duyệt
                {!rosterQuery.isPending && ` (${rosterEntries.length})`}
              </div>
              {rosterQuery.isPending ? (
                <p className="mt-2 text-xs text-[#434651]">Đang tải danh sách sinh viên...</p>
              ) : rosterQuery.isError ? (
                <p className="mt-2 text-xs text-rose-700">
                  Không tải được danh sách sinh viên. Vui lòng thử lại.
                </p>
              ) : rosterEntries.length === 0 ? (
                <p className="mt-2 text-xs text-amber-800">
                  Chương trình chưa có sinh viên đang học. Không thể mở đợt xét duyệt bắt buộc.
                </p>
              ) : (
                <>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs text-[#434651]">
                    {rosterEntries.map((entry) => (
                      <li
                        key={entry.enrollmentId}
                        className="flex items-center justify-between gap-2 rounded-md bg-white px-2.5 py-1.5"
                      >
                        <span className="truncate">{entry.studentName ?? entry.studentId}</span>
                        <span className="shrink-0 font-mono text-[11px] text-[#747782]">
                          {entry.studentCode ?? '—'}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-[#434651]">
                    Toàn bộ sinh viên đang học của chương trình đều nằm trong danh sách và không thể
                    chọn hoặc bỏ từng người. Danh sách được cố định tại thời điểm mở đợt lần đầu.
                  </p>
                </>
              )}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-name">
              TÊN ĐỢT XÉT DUYỆT <span className="text-rose-600">*</span>
            </label>
            <input
              id="cycle-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Tuyển đầu vào KSTN Kỹ thuật Phần mềm - Năm học 2025-2026 (Đợt 1)"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-[#434651]" htmlFor="cycle-note">
              MÔ TẢ / GHI CHÚ
            </label>
            <textarea
              id="cycle-note"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú cho sinh viên..."
              className="mt-1.5 w-full rounded-lg border border-[#c4c6d2] bg-white p-3 text-sm focus:border-[#002b6b] focus:outline-none"
            />
          </div>

          {/* Numbers: Year, Quota, Min Score */}
          <div className={`grid gap-4 ${isRosterCycle ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
            {!isRosterCycle && (
              <>
                <div>
                  <label
                    className="block text-xs font-semibold text-[#434651]"
                    htmlFor="cycle-university-year"
                  >
                    NĂM THỨ ĐẠI HỌC (THÔNG TIN)
                  </label>
                  <input
                    id="cycle-university-year"
                    type="number"
                    min={1}
                    max={6}
                    value={eligibleUniversityYear}
                    onChange={(e) => setEligibleUniversityYear(Number(e.target.value))}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#747782]">Dành cho SV năm thứ</p>
                </div>

                <div>
                  <label
                    className="block text-xs font-semibold text-[#434651]"
                    htmlFor="cycle-quota"
                  >
                    CHỈ TIÊU TUYỂN (SV)
                  </label>
                  <input
                    id="cycle-quota"
                    type="number"
                    min={1}
                    value={quota}
                    onChange={(e) => setQuota(e.target.value)}
                    placeholder="VD: 30"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#747782]">Bỏ trống nếu không giới hạn</p>
                </div>
              </>
            )}

            <div>
              <label
                className="block text-xs font-semibold text-[#434651]"
                htmlFor="cycle-min-score"
              >
                ĐIỂM SÀN TỐI THIỂU
              </label>
              <input
                id="cycle-min-score"
                type="number"
                step="0.1"
                min={0}
                value={minimumRequiredScore}
                onChange={(e) => setMinimumRequiredScore(e.target.value)}
                placeholder="VD: 70.0"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-sm focus:border-[#002b6b] focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-[#747782]">Điểm tổng tiêu chí tối thiểu</p>
            </div>
          </div>

          {/* Allow paper submission */}
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <input
              type="checkbox"
              id="allowPaperSubmission"
              checked={allowPaperSubmission}
              onChange={(e) => setAllowPaperSubmission(e.target.checked)}
              className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b]"
            />
            <label
              htmlFor="allowPaperSubmission"
              className="cursor-pointer text-xs leading-relaxed text-slate-700"
            >
              <span className="font-bold text-slate-900">Cho phép nộp hồ sơ giấy tại Khoa:</span>{' '}
              Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa để cán bộ tiếp nhận.
            </label>
          </div>

          {/* Timeline */}
          <div className="space-y-3 rounded-xl border border-[#e0e3e6] bg-slate-50/50 p-4">
            <h3 className="text-xs font-bold tracking-wider text-[#002b6b] uppercase">
              Khung thời gian tổ chức đợt
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-app-start"
                >
                  BẮT ĐẦU NHẬN HỒ SƠ <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-app-start"
                  type="datetime-local"
                  value={applicationStartAt}
                  onChange={(e) => setApplicationStartAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-app-end"
                >
                  KẾT THÚC NHẬN HỒ SƠ <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-app-end"
                  type="datetime-local"
                  value={applicationEndAt}
                  onChange={(e) => setApplicationEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-review-start"
                >
                  BẮT ĐẦU XÉT DUYỆT / CHẤM ĐIỂM <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-review-start"
                  type="datetime-local"
                  value={reviewStartAt}
                  onChange={(e) => setReviewStartAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label
                  className="block text-[11px] font-semibold text-[#434651]"
                  htmlFor="cycle-review-end"
                >
                  KẾT THÚC XÉT DUYỆT <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cycle-review-end"
                  type="datetime-local"
                  value={reviewEndAt}
                  onChange={(e) => setReviewEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#c4c6d2] bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={createMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || !programId || !scoringRuleSetVersionId}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {createMutation.isPending ? (
                <>
                  <LoaderCircle className="mr-2 size-4 animate-spin" /> Đang tạo...
                </>
              ) : (
                'Tạo đợt xét duyệt (Bản nháp)'
              )}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
