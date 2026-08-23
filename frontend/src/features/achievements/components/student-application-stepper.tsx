'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CalendarX2,
  Clock,
  FileCheck,
  FileText,
  GraduationCap,
  LoaderCircle,
  Save,
  Send,
  Eye,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useReducer, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import {
  saveApplicationDraft,
  submitActiveApplication,
} from '@/features/achievements/api/achievements.api';
import {
  achievementQueryKeys,
  activeApplicationQueryOptions,
  activeCycleQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { getApiErrorMessage } from '@/lib/api-error';

import { AchievementSelector } from './achievement-selector';

interface ApplicationScreenState {
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  selections: Record<string, string[]>;
  step: number;
}

type ApplicationScreenAction =
  | { application: StudentApplication; type: 'initialize' }
  | { criterionCode: string; ids: string[]; type: 'select' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { step: number; type: 'step' };

const initialScreenState: ApplicationScreenState = {
  initialized: false,
  message: null,
  selections: {},
  step: 1,
};

function applicationScreenReducer(
  state: ApplicationScreenState,
  action: ApplicationScreenAction,
): ApplicationScreenState {
  switch (action.type) {
    case 'initialize':
      return {
        ...state,
        initialized: true,
        selections: Object.fromEntries(
          action.application.selections.map((item) => [item.criterionCode, item.achievementIds]),
        ),
        step: action.application.status === 'DRAFT' ? 1 : 3,
      };
    case 'message':
      return { ...state, message: action.message };
    case 'select':
      return {
        ...state,
        selections: {
          ...state.selections,
          [action.criterionCode]: action.ids,
        },
      };
    case 'step':
      return { ...state, step: Math.max(1, Math.min(3, action.step)) };
  }
}

export function StudentApplicationStepper({
  achievements,
  onApplicationChanged,
}: {
  achievements: StudentAchievement[];
  onApplicationChanged: () => Promise<void>;
}) {
  const queryClient = useQueryClient();
  const cycleQuery = useQuery(activeCycleQueryOptions());
  const applicationQuery = useQuery(activeApplicationQueryOptions());
  const [screen, dispatch] = useReducer(applicationScreenReducer, initialScreenState);
  const [now, setNow] = useState(() => Date.now());
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>('CRITERIA_INFO');

  const cycle = cycleQuery.data ?? null;
  const application = applicationQuery.data ?? null;
  const { message, selections, step } = screen;

  const saveDraftMutation = useMutation({
    mutationFn: saveApplicationDraft,
    onSuccess: (saved) => {
      queryClient.setQueryData(achievementQueryKeys.activeApplication(), saved);
    },
  });
  const submitMutation = useMutation({
    mutationFn: async (draft: StudentApplication['selections']): Promise<StudentApplication> => {
      await saveApplicationDraft(draft);
      return submitActiveApplication();
    },
    onSuccess: (submittedApplication) => {
      queryClient.setQueryData(achievementQueryKeys.activeApplication(), submittedApplication);
    },
  });

  useEffect(() => {
    if (application && !screen.initialized) {
      dispatch({ application, type: 'initialize' });
    }
  }, [application, screen.initialized]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const expired = cycle ? now > new Date(cycle.applicationEndAt).getTime() : false;
  const submitted = Boolean(application && application.status !== 'DRAFT');
  const readOnly = expired || submitted;
  const missingMandatory = useMemo(
    () =>
      cycle?.criteria.filter(
        (criterion) =>
          criterion.isMandatory &&
          criterion.requiresStudentSelection &&
          !(selections[criterion.code]?.length > 0),
      ) ?? [],
    [cycle, selections],
  );

  const payload = Object.entries(selections)
    .filter(([, achievementIds]) => achievementIds.length)
    .map(([criterionCode, achievementIds]) => ({ criterionCode, achievementIds }));

  async function saveDraft() {
    dispatch({ message: null, type: 'message' });
    try {
      await saveDraftMutation.mutateAsync(payload);
      dispatch({
        message: {
          error: false,
          text: 'Đã lưu hồ sơ nháp và khóa các thành tích đã chọn.',
        },
        type: 'message',
      });
      await onApplicationChanged();
    } catch (error) {
      dispatch({
        message: {
          error: true,
          text: getApiErrorMessage(error, {
            fallback: 'Không thể lưu hồ sơ nháp. Vui lòng thử lại.',
          }),
        },
        type: 'message',
      });
    }
  }

  async function submit() {
    if (missingMandatory.length) {
      dispatch({
        message: {
          error: true,
          text: `Còn thiếu tiêu chí bắt buộc: ${missingMandatory.map((item) => item.name).join(', ')}.`,
        },
        type: 'message',
      });
      return;
    }
    dispatch({ message: null, type: 'message' });
    try {
      await submitMutation.mutateAsync(payload);
      dispatch({ step: 3, type: 'step' });
      dispatch({
        message: { error: false, text: 'Đã nộp hồ sơ xét tuyển thành công.' },
        type: 'message',
      });
      await onApplicationChanged();
    } catch (error) {
      dispatch({
        message: {
          error: true,
          text: getApiErrorMessage(error, {
            fallback: 'Không thể nộp hồ sơ. Vui lòng thử lại.',
          }),
        },
        type: 'message',
      });
    }
  }

  const loading = cycleQuery.isPending;
  const busy = saveDraftMutation.isPending || submitMutation.isPending;

  if (loading) {
    return <ApplicationSkeleton />;
  }

  // 1. KHI KHÔNG CÓ ĐỢT XÉT TUYỂN
  if (!cycle) {
    return (
      <section
        aria-labelledby="active-cycle-empty-title"
        className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-7 text-center shadow-xs"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <CalendarX2 className="size-7" />
        </div>
        <h3 id="active-cycle-empty-title" className="mt-3.5 text-base font-bold text-slate-900">
          Hiện tại không có đợt xét tuyển nào
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
          Khi Khoa hoặc Nhà trường mở đợt xét tuyển mới, thông tin đợt xét tuyển và các tiêu chí đánh giá sẽ hiển thị tại đây để bạn đăng ký.
        </p>
      </section>
    );
  }

  const mandatoryCount = cycle.criteria.filter((item) => item.isMandatory).length;

  // 2. KHI CÓ ĐỢT XÉT TUYỂN
  return (
    <>
      <article
        onClick={() => {
          setActiveTab(submitted ? 'APPLY_STEPPER' : 'CRITERIA_INFO');
          setShowDetailModal(true);
        }}
        className="group relative cursor-pointer overflow-hidden rounded-2xl border border-[#395ca5]/20 bg-gradient-to-br from-white via-white to-[#f0f4fd] p-5 shadow-[0_2px_12px_rgba(0,43,107,0.04)] transition-all duration-200 hover:border-[#002b6b]/40 hover:shadow-md sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#395ca5]/20 bg-[#e9efff] text-[#002b6b] shadow-2xs transition-colors duration-200 group-hover:bg-[#002b6b] group-hover:text-white">
              <GraduationCap className="size-6" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff]/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#002b6b]">
                  {cycle.scoringRuleSet.code}
                </span>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                  {cycle.scoringRuleSet.versionCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    expired
                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                      : submitted
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border border-blue-200 bg-blue-50 text-blue-700'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      expired ? 'bg-rose-500' : submitted ? 'bg-emerald-500' : 'bg-blue-500 animate-pulse'
                    }`}
                  />
                  {expired ? 'Đã hết hạn' : submitted ? 'Đã nộp hồ sơ' : 'Đang nhận hồ sơ'}
                </span>
              </div>

              <h3 className="mt-2 text-lg font-bold text-slate-900 transition-colors group-hover:text-[#002b6b]">
                {cycle.name}
              </h3>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-1.5">
                  <Clock className="size-3.5 text-slate-400" />
                  <span>
                    Hạn nộp:{' '}
                    <strong className="font-semibold text-slate-800">
                      {new Intl.DateTimeFormat('vi-VN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }).format(new Date(cycle.applicationEndAt))}
                    </strong>
                  </span>
                </div>
                <span className="text-slate-300">•</span>
                <div className="flex items-center gap-1.5">
                  <FileText className="size-3.5 text-slate-400" />
                  <span>
                    {cycle.criteria.length} tiêu chí ({mandatoryCount} bắt buộc)
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
            <Button
              type="button"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab(submitted ? 'APPLY_STEPPER' : 'CRITERIA_INFO');
                setShowDetailModal(true);
              }}
              className="h-10 border-[#002b6b]/40 bg-white font-semibold text-[#002b6b] shadow-2xs transition-all group-hover:border-[#002b6b] group-hover:bg-[#002b6b] group-hover:text-white"
            >
              <Eye className="mr-1.5 size-4" /> Xem thông tin đợt xét tuyển
            </Button>
          </div>
        </div>
      </article>

      {/* 3. MODAL CHI TIẾT ĐỢT XÉT TUYỂN */}
      {showDetailModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cycle-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in"
          onClick={() => setShowDetailModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in zoom-in-95 duration-150"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/60 px-6 py-5">
              <div className="min-w-0 flex-1 pr-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#002b6b]">
                    {cycle.scoringRuleSet.code}
                  </span>
                  <span className="rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {cycle.scoringRuleSet.versionCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      expired
                        ? 'bg-rose-50 text-rose-700'
                        : submitted
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        expired ? 'bg-rose-500' : submitted ? 'bg-emerald-500' : 'bg-blue-500'
                      }`}
                    />
                    {expired ? 'Đã hết hạn' : submitted ? 'Đã nộp hồ sơ' : 'Đang nhận hồ sơ'}
                  </span>
                </div>
                <h2 id="cycle-modal-title" className="mt-2 text-xl font-bold text-slate-900">
                  {cycle.name}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Thời gian nhận hồ sơ:{' '}
                  <strong>
                    {new Intl.DateTimeFormat('vi-VN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(cycle.applicationStartAt))}{' '}
                    —{' '}
                    {new Intl.DateTimeFormat('vi-VN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(cycle.applicationEndAt))}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                className="grid size-9 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                aria-label="Đóng modal"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 px-6 pt-3">
              <button
                type="button"
                onClick={() => setActiveTab('CRITERIA_INFO')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  activeTab === 'CRITERIA_INFO'
                    ? 'border-[#002b6b] text-[#002b6b]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BookOpen className="size-4" />
                Thông tin & Bộ tiêu chí ({cycle.criteria.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('APPLY_STEPPER')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  activeTab === 'APPLY_STEPPER'
                    ? 'border-[#002b6b] text-[#002b6b]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <FileCheck className="size-4" />
                {submitted ? 'Hồ sơ xét tuyển của bạn' : 'Đăng ký nộp hồ sơ'}
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'CRITERIA_INFO' ? (
                <div className="space-y-6">
                  {/* Overview Card */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-700">
                    <p className="font-semibold text-slate-900">{cycle.scoringRuleSet.title}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      Đợt xét tuyển gồm <strong>{cycle.criteria.length} tiêu chí</strong>, trong đó có{' '}
                      <strong className="text-amber-700">{mandatoryCount} tiêu chí bắt buộc</strong>. Các dữ liệu điểm trung bình hoặc rèn luyện do hệ thống cung cấp không yêu cầu sinh viên tải minh chứng thủ công.
                    </p>
                  </div>

                  {/* Criteria Cards Grid */}
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                      Danh sách các tiêu chí đánh giá
                    </h3>
                    <div className="mt-3 grid gap-3">
                      {cycle.criteria.map((criterion, idx) => (
                        <div
                          key={criterion.code}
                          className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-[#395ca5]/30 hover:shadow-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="grid size-6 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                                {idx + 1}
                              </span>
                              <span className="font-mono text-xs font-bold text-[#002b6b]">
                                {criterion.code}
                              </span>
                              <h4 className="font-semibold text-slate-900">{criterion.name}</h4>
                            </div>
                            <div className="flex items-center gap-2">
                              {criterion.isMandatory ? (
                                <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                  Bắt buộc
                                </span>
                              ) : (
                                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                  Tùy chọn
                                </span>
                              )}
                              <span className="rounded-md bg-[#e9efff] px-2 py-0.5 text-[11px] font-bold text-[#002b6b]">
                                Tối đa: {criterion.pointsDescription} điểm
                              </span>
                            </div>
                          </div>

                          {criterion.condition ? (
                            <p className="mt-2 text-xs leading-relaxed text-slate-600">
                              <strong>Điều kiện:</strong> {criterion.condition}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="button"
                      onClick={() => setActiveTab('APPLY_STEPPER')}
                      className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                    >
                      {submitted ? 'Xem hồ sơ đã nộp' : 'Tiến hành đăng ký nộp hồ sơ'}
                    </Button>
                  </div>
                </div>
              ) : (
                /* Application Stepper Form */
                <div className="space-y-6">
                  <ol className="grid grid-cols-3 gap-2" aria-label="Các bước nộp hồ sơ">
                    {['Thông tin đợt', 'Chọn thành tích', 'Kiểm tra và nộp'].map((label, index) => {
                      const number = index + 1;
                      return (
                        <li
                          key={label}
                          className={`rounded-lg border p-3 text-center text-[12px] font-semibold ${
                            step === number
                              ? 'border-[#395ca5] bg-[#d9e2ff] text-[#002b6b]'
                              : 'border-[#e0e3e6] bg-white text-[#747782]'
                          }`}
                        >
                          <span className="block text-base">{number}</span>
                          {label}
                        </li>
                      );
                    })}
                  </ol>

                  {expired && (
                    <div
                      role="alert"
                      className="flex gap-2 rounded-lg border border-[#ffb4ab] bg-[#ffdad6] p-3 text-sm text-[#93000a]"
                    >
                      <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                      Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ xem.
                    </div>
                  )}

                  {message && (
                    <div
                      role={message.error ? 'alert' : 'status'}
                      className={`rounded-lg p-3 text-sm ${
                        message.error ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#d7f5e5] text-[#0b6b3e]'
                      }`}
                    >
                      {message.text}
                    </div>
                  )}

                  {step === 1 && (
                    <div className="rounded-xl bg-slate-50 p-4 text-sm text-[#434651]">
                      <p className="font-semibold text-[#191c1e]">{cycle.scoringRuleSet.title}</p>
                      <p className="mt-2 text-xs leading-relaxed">
                        Có {cycle.criteria.length} tiêu chí, gồm {mandatoryCount} tiêu chí bắt buộc. Nhấn &quot;Tiếp tục&quot; để đối chiếu và chọn các thành tích hợp lệ của bạn cho từng tiêu chí.
                      </p>
                    </div>
                  )}

                  {step === 2 && (
                    <div className="grid gap-4">
                      {cycle.criteria.map((criterion) => (
                        <AchievementSelector
                          key={criterion.code}
                          criterion={criterion}
                          achievements={achievements}
                          disabled={readOnly || !criterion.requiresStudentSelection}
                          selectedIds={selections[criterion.code] ?? []}
                          onChange={(ids) =>
                            dispatch({ criterionCode: criterion.code, ids, type: 'select' })
                          }
                        />
                      ))}
                    </div>
                  )}

                  {step === 3 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <h3 className="font-bold text-slate-900">Tóm tắt hồ sơ đăng ký</h3>
                      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
                        <div className="rounded-lg bg-slate-50 p-3">
                          <dt className="text-xs text-[#747782]">Tiêu chí đã khai báo</dt>
                          <dd className="mt-1 text-lg font-bold text-slate-900">{payload.length}</dd>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                          <dt className="text-xs text-[#747782]">Thành tích đã chọn</dt>
                          <dd className="mt-1 text-lg font-bold text-slate-900">
                            {payload.reduce((sum, item) => sum + item.achievementIds.length, 0)}
                          </dd>
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3">
                          <dt className="text-xs text-[#747782]">Tiêu chí bắt buộc còn thiếu</dt>
                          <dd
                            className={`mt-1 text-lg font-bold ${
                              missingMandatory.length ? 'text-[#ba1a1a]' : 'text-[#0b6b3e]'
                            }`}
                          >
                            {missingMandatory.length}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}

                  <footer className="flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={step === 1}
                      onClick={() => dispatch({ step: step - 1, type: 'step' })}
                      className="border-[#002b6b]/35 bg-white text-[#002b6b] transition-all hover:border-[#002b6b]/60 hover:bg-[#002b6b]/5 hover:text-[#002b6b]"
                    >
                      <ArrowLeft
                        aria-hidden="true"
                        className="mr-1.5 size-4 transition-transform duration-200 group-hover/button:-translate-x-1"
                      />
                      Quay lại
                    </Button>
                    {!readOnly && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void saveDraft()}
                        className="sm:ml-auto"
                      >
                        {busy ? <LoaderCircle className="animate-spin" /> : <Save />} Lưu nháp
                      </Button>
                    )}
                    {step < 3 ? (
                      <Button
                        type="button"
                        onClick={() => dispatch({ step: step + 1, type: 'step' })}
                        className={readOnly ? 'sm:ml-auto' : ''}
                      >
                        Tiếp tục
                      </Button>
                    ) : !readOnly ? (
                      <Button
                        type="button"
                        disabled={busy || missingMandatory.length > 0}
                        onClick={() => void submit()}
                        className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                      >
                        {busy ? <LoaderCircle className="animate-spin" /> : <Send />} Nộp hồ sơ
                      </Button>
                    ) : null}
                  </footer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
