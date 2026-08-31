'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCheck,
  FileDown,
  FileText,
  GraduationCap,
  Info,
  LoaderCircle,
  Printer,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useReducer, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import {
  saveApplicationDraft,
  submitApplication,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import { AchievementSelector } from '@/features/achievements/components/achievement-selector';
import {
  ApplicationFormData,
  ApplicationFormFields,
} from '@/features/achievements/components/application-form-fields';
import {
  achievementQueryKeys,
  admissionCycleQueryOptions,
  applicationFormPrefillQueryOptions,
  myApplicationQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface ApplicationScreenState {
  applicationForm: Partial<ApplicationFormData>;
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  selections: Record<string, string[]>;
  step: number;
  submissionMethod: 'ONLINE' | 'PAPER';
}

type ApplicationScreenAction =
  | { application: StudentApplication; type: 'initialize' }
  | { criterionCode: string; ids: string[]; type: 'select' }
  | { field: keyof ApplicationFormData; type: 'form_field'; value: unknown }
  | { form: Partial<ApplicationFormData>; type: 'form_prefill' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { method: 'ONLINE' | 'PAPER'; type: 'submission_method' }
  | { step: number; type: 'step' };

const initialScreenState: ApplicationScreenState = {
  applicationForm: {},
  initialized: false,
  message: null,
  selections: {},
  step: 1,
  submissionMethod: 'ONLINE',
};

function applicationScreenReducer(
  state: ApplicationScreenState,
  action: ApplicationScreenAction,
): ApplicationScreenState {
  switch (action.type) {
    case 'initialize': {
      const app = action.application;
      const selectionsMap = Object.fromEntries(
        app.selections.map((item) => [item.criterionCode, item.achievementIds]),
      );
      const isSubmitted = Boolean(app.status && app.status !== 'DRAFT');
      return {
        ...state,
        applicationForm: (app.applicationForm as Partial<ApplicationFormData>) || state.applicationForm,
        initialized: true,
        selections: selectionsMap,
        step: isSubmitted ? 4 : state.step,
        submissionMethod: app.submissionMethod || 'ONLINE',
      };
    }
    case 'form_prefill':
      return {
        ...state,
        applicationForm: {
          ...action.form,
          ...state.applicationForm,
        },
      };
    case 'form_field':
      return {
        ...state,
        applicationForm: {
          ...state.applicationForm,
          [action.field]: action.value,
        },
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
    case 'submission_method':
      return { ...state, submissionMethod: action.method };
    case 'step':
      return { ...state, step: Math.max(1, Math.min(4, action.step)) };
  }
}

const STEP_LABELS = [
  'Thông tin đợt',
  'Đơn xin xét tuyển',
  'Chọn thành tích',
  'Kiểm tra và nộp',
];

export function StudentApplicationStepper({
  cycleId,
  achievements,
  onApplicationChanged,
  onClose,
}: {
  achievements: StudentAchievement[];
  cycleId: string;
  onApplicationChanged: () => Promise<void>;
  onClose?: () => void;
}) {
  const queryClient = useQueryClient();
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId));
  const applicationQuery = useQuery(myApplicationQueryOptions(cycleId));
  const prefillQuery = useQuery(applicationFormPrefillQueryOptions(cycleId));

  const [screen, dispatch] = useReducer(applicationScreenReducer, initialScreenState);
  const [activeTab, setActiveTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>('CRITERIA_INFO');
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);

  const cycle = cycleQuery.data ?? null;
  const application = applicationQuery.data ?? null;
  const prefill = prefillQuery.data ?? null;
  const { applicationForm, message, selections, step, submissionMethod } = screen;

  const saveDraftMutation = useMutation({
    mutationFn: (input: {
      applicationForm?: Record<string, unknown>;
      selections: StudentApplication['selections'];
      submissionMethod?: 'ONLINE' | 'PAPER';
    }) => saveApplicationDraft(cycleId, input),
    onSuccess: (saved) => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), saved);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (input: {
      applicationForm?: Record<string, unknown>;
      selections: StudentApplication['selections'];
      submissionMethod?: 'ONLINE' | 'PAPER';
    }) => {
      await saveApplicationDraft(cycleId, input);
      return submitApplication(cycleId);
    },
    onSuccess: (submittedApp) => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), submittedApp);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: () => withdrawApplication(cycleId),
    onSuccess: () => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), null);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      notification.success('Đã rút hồ sơ nháp thành công.');
      setIsWithdrawModalOpen(false);
      onClose?.();
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể rút hồ sơ nháp.' }));
    },
  });

  // Sync application state
  useEffect(() => {
    if (application && !screen.initialized) {
      dispatch({ application, type: 'initialize' });
      if (application.status && application.status !== 'DRAFT') {
        setActiveTab('APPLY_STEPPER');
      }
    }
  }, [application, screen.initialized]);

  // Apply prefill once prefill data arrives and if fields are not filled
  useEffect(() => {
    if (prefill && screen.initialized && (!applicationForm.fullName || !applicationForm.studentCode)) {
      const prefilled: Partial<ApplicationFormData> = {};
      (Object.keys(prefill) as Array<keyof typeof prefill>).forEach((k) => {
        if (prefill[k]?.value !== null && prefill[k]?.value !== undefined) {
          (prefilled as any)[k] = prefill[k].value;
        }
      });
      dispatch({ form: prefilled, type: 'form_prefill' });
    }
  }, [prefill, screen.initialized, applicationForm.fullName, applicationForm.studentCode]);

  const expired = cycle ? Date.now() > new Date(cycle.applicationEndAt).getTime() : false;
  const submitted = Boolean(application && application.status !== 'DRAFT');
  const readOnly = expired || submitted;

  const missingMandatory = useMemo(() => {
    if (!cycle) return [];
    return cycle.criteria.filter(
      (criterion) =>
        criterion.isMandatory &&
        criterion.requiresStudentSelection &&
        !(selections[criterion.code]?.length > 0),
    );
  }, [cycle, selections]);

  const payloadSelections = useMemo(
    () =>
      Object.entries(selections)
        .filter(([, achievementIds]) => achievementIds.length)
        .map(([criterionCode, achievementIds]) => ({ criterionCode, achievementIds })),
    [selections],
  );

  async function handleSaveDraft() {
    dispatch({ message: null, type: 'message' });
    try {
      await saveDraftMutation.mutateAsync({
        applicationForm: applicationForm as Record<string, unknown>,
        selections: payloadSelections,
        submissionMethod,
      });
      dispatch({
        message: {
          error: false,
          text: 'Đã lưu hồ sơ nháp và thông tin đơn xét tuyển thành công.',
        },
        type: 'message',
      });
      await onApplicationChanged();
      notification.success('Đã lưu hồ sơ nháp.');
    } catch (error) {
      const errText = getApiErrorMessage(error, {
        fallback: 'Không thể lưu hồ sơ nháp. Vui lòng thử lại.',
      });
      dispatch({ message: { error: true, text: errText }, type: 'message' });
      notification.error(errText);
    }
  }

  async function handleSubmit() {
    if (!applicationForm.fullName || !applicationForm.studentCode || !applicationForm.academicResult || !applicationForm.conductResult) {
      dispatch({
        message: {
          error: true,
          text: 'Vui lòng hoàn thiện các trường thông tin bắt buộc trong Đơn xin xét tuyển (Bước 2).',
        },
        type: 'message',
      });
      dispatch({ step: 2, type: 'step' });
      return;
    }

    if (!applicationForm.commitmentAccepted) {
      dispatch({
        message: {
          error: true,
          text: 'Vui lòng đánh dấu chấp thuận cam kết trong Đơn xin xét tuyển.',
        },
        type: 'message',
      });
      dispatch({ step: 2, type: 'step' });
      return;
    }

    if (missingMandatory.length) {
      dispatch({
        message: {
          error: true,
          text: `Còn thiếu tiêu chí bắt buộc: ${missingMandatory.map((item) => item.name).join(', ')}.`,
        },
        type: 'message',
      });
      dispatch({ step: 3, type: 'step' });
      return;
    }

    dispatch({ message: null, type: 'message' });
    try {
      await submitMutation.mutateAsync({
        applicationForm: applicationForm as Record<string, unknown>,
        selections: payloadSelections,
        submissionMethod,
      });
      dispatch({ step: 4, type: 'step' });
      dispatch({
        message: {
          error: false,
          text:
            submissionMethod === 'PAPER'
              ? 'Đã nộp hồ sơ xét tuyển thành công! Vui lòng in đơn và nộp kèm minh chứng tại Văn phòng Khoa để được xác nhận.'
              : 'Đã nộp hồ sơ xét tuyển trực tuyến thành công.',
        },
        type: 'message',
      });
      await onApplicationChanged();
      notification.success('Đã nộp hồ sơ xét tuyển thành công!');
    } catch (error) {
      const errText = getApiErrorMessage(error, {
        fallback: 'Không thể nộp hồ sơ. Vui lòng kiểm tra lại.',
      });
      dispatch({ message: { error: true, text: errText }, type: 'message' });
      notification.error(errText);
    }
  }

  const loading = cycleQuery.isPending || applicationQuery.isPending;
  const busy = saveDraftMutation.isPending || submitMutation.isPending || withdrawMutation.isPending;

  if (loading || !cycle) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      >
        <div className="w-full max-w-4xl rounded-2xl bg-white p-8">
          <ApplicationSkeleton />
        </div>
      </div>
    );
  }

  const mandatoryCount = cycle.criteria.filter((item) => item.isMandatory).length;

  return (
    <>
      <article
        onClick={() => {
          setActiveTab(submitted ? 'APPLY_STEPPER' : 'CRITERIA_INFO');
          setShowDetailModal(true);
        }}
        className="relative cursor-pointer overflow-hidden rounded-2xl border border-[#395ca5]/20 bg-gradient-to-br from-white via-white to-[#f0f4fd] p-5 shadow-[0_2px_12px_rgba(0,43,107,0.04)] transition-all duration-200 hover:border-[#002b6b]/40 hover:shadow-md sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#395ca5]/20 bg-[#e9efff] text-[#002b6b] shadow-2xs transition-colors duration-200">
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
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${expired
                    ? 'border border-rose-200 bg-rose-50 text-rose-700'
                    : submitted
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border border-blue-200 bg-blue-50 text-blue-700'
                    }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${expired ? 'bg-rose-500' : submitted ? 'bg-emerald-500' : 'bg-blue-500 animate-pulse'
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cycle-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs transition-opacity duration-200 animate-in fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in zoom-in-95 duration-150"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
          <div className="min-w-0 flex-1 pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#002b6b]">
                {cycle.scoringRuleSet.code}
              </span>
              <span className="rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                {cycle.scoringRuleSet.versionCode}
              </span>
              <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
                Đợt {cycle.roundNumber} {cycle.roundNumber > 1 ? '(Bổ sung)' : ''}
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
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="grid size-9 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
              aria-label="Đóng modal"
            >
              <X className="size-5" />
            </button>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200 px-6 pt-2 bg-white">
          <button
            type="button"
            onClick={() => setActiveTab('CRITERIA_INFO')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'CRITERIA_INFO'
                ? 'border-[#002b6b] text-[#002b6b]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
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
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${expired
                      ? 'bg-rose-50 text-rose-700'
                      : submitted
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-blue-50 text-blue-700'
                      }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${expired ? 'bg-rose-500' : submitted ? 'bg-emerald-500' : 'bg-blue-500'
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
            <BookOpen className="size-4" />
            Thông tin & Tiêu chí ({cycle.criteria.length})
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
                  <strong className="text-amber-700">{mandatoryCount} tiêu chí bắt buộc</strong>.
                  {cycle.allowPaperSubmission
                    ? ' Đợt này hỗ trợ cả hình thức nộp trực tuyến lẫn in nộp đơn giấy tại Văn phòng Khoa.'
                    : ' Đợt này chỉ nhận hồ sơ trực tuyến.'}
                </p>
              </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 px-6 pt-3">
              <button
                type="button"
                onClick={() => setActiveTab('CRITERIA_INFO')}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${activeTab === 'CRITERIA_INFO'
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
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${activeTab === 'APPLY_STEPPER'
                  ? 'border-[#002b6b] text-[#002b6b]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
              >
                <FileCheck className="size-4" />
                {submitted ? 'Hồ sơ xét tuyển của bạn' : 'Đăng ký nộp hồ sơ'}
              </button>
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
            /* Application Stepper Form (4 Steps) */
            <div className="space-y-6">
              {/* Stepper Progress Bar */}
              <ol className="grid grid-cols-4 gap-2" aria-label="Các bước nộp hồ sơ">
                {STEP_LABELS.map((label, index) => {
                  const number = index + 1;
                  const isActive = step === number;
                  const isDone = step > number || submitted;

                  return (
                    <li
                      key={label}
                      className={`rounded-lg border p-2.5 text-center text-xs font-semibold transition-all ${
                        isActive
                          ? 'border-[#395ca5] bg-[#d9e2ff] text-[#002b6b]'
                          : isDone
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                            : 'border-[#e0e3e6] bg-white text-[#747782]'
                      }`}
                    >
                      <span className="block text-sm font-bold">{number}</span>
                      <span className="truncate block">{label}</span>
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

              {/* BƯỚC 1: Thông tin đợt */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-slate-50 p-5 text-sm text-[#434651] space-y-3">
                    <p className="font-semibold text-lg text-[#191c1e]">{cycle.name}</p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      Đợt xét tuyển thuộc chương trình Kỹ sư tài năng. Quy trình nộp hồ sơ gồm 4 bước:
                    </p>
                    <ul className="text-xs space-y-1.5 pl-4 list-disc text-slate-700">
                      <li><strong>Bước 1:</strong> Xác nhận thông tin đợt xét tuyển và quy chế.</li>
                      <li><strong>Bước 2:</strong> Điền và kiểm tra thông tin Đơn xin xét tuyển (PHỤ LỤC 1).</li>
                      <li><strong>Bước 3:</strong> Chọn các thành tích đã khai báo tương ứng với từng tiêu chí đánh giá.</li>
                      <li><strong>Bước 4:</strong> Lựa chọn hình thức nộp (Trực tuyến / Đơn giấy) và xác nhận nộp hồ sơ.</li>
                    </ul>
                  </div>
                </div>
              )}

              {/* BƯỚC 2: Đơn xin xét tuyển */}
              {step === 2 && (
                <ApplicationFormFields
                  formData={applicationForm}
                  onChange={(field, val) => dispatch({ field, type: 'form_field', value: val })}
                  prefill={prefill}
                  readOnly={readOnly}
                />
              )}

              {/* BƯỚC 3: Chọn thành tích */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-blue-50/70 border border-blue-200/80 p-3.5 text-xs text-blue-900 flex items-start gap-2">
                    <Info className="size-4 shrink-0 mt-0.5 text-[#002b6b]" />
                    <span>
                      Đối chiếu từng tiêu chí với danh sách thành tích của bạn. Với tiêu chí yêu cầu minh chứng, hệ thống sẽ tự động liên kết các tệp minh chứng đã đính kèm.
                    </span>
                  </div>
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
                </div>
              )}

              {/* BƯỚC 4: Kiểm tra và nộp */}
              {step === 4 && (
                <div className="space-y-6">
                  <ol className="grid grid-cols-3 gap-2" aria-label="Các bước nộp hồ sơ">
                    {['Thông tin đợt', 'Chọn thành tích', 'Kiểm tra và nộp'].map((label, index) => {
                      const number = index + 1;
                      return (
                        <li
                          key={label}
                          className={`rounded-lg border p-3 text-center text-[12px] font-semibold ${step === number
                            ? 'border-[#395ca5] bg-[#d9e2ff] text-[#002b6b]'
                            : 'border-[#e0e3e6] bg-white text-[#747782]'
                            }`}
                  {/* Summary Stats */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 shadow-3xs">
                    <h3 className="font-bold text-slate-900 text-sm uppercase tracking-wider text-[#002b6b]">
                      Thống kê hồ sơ đăng ký
                    </h3>
                    <dl className="grid gap-4 text-sm sm:grid-cols-3">
                      <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                        <dt className="text-xs text-[#747782]">Tiêu chí đã chọn thành tích</dt>
                        <dd className="mt-1 text-xl font-bold text-slate-900">{payloadSelections.length}</dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                        <dt className="text-xs text-[#747782]">Tổng thành tích đính kèm</dt>
                        <dd className="mt-1 text-xl font-bold text-slate-900">
                          {payloadSelections.reduce((sum, item) => sum + item.achievementIds.length, 0)}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                        <dt className="text-xs text-[#747782]">Tiêu chí bắt buộc còn thiếu</dt>
                        <dd
                          className={`mt-1 text-xl font-bold ${
                            missingMandatory.length ? 'text-[#ba1a1a]' : 'text-[#0b6b3e]'
                          }`}
                        >
                          {missingMandatory.length}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {message && (
                    <div
                      role={message.error ? 'alert' : 'status'}
                      className={`rounded-lg p-3 text-sm ${message.error ? 'bg-[#ffdad6] text-[#93000a]' : 'bg-[#d7f5e5] text-[#0b6b3e]'
                        }`}
                    >
                      {message.text}
                  {/* Summary of Student Form */}
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 shadow-3xs text-xs">
                    <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[#002b6b] border-b pb-2">
                      Tóm tắt Đơn xin xét tuyển (PHỤ LỤC 1)
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2 text-slate-700">
                      <div><strong>Họ và tên:</strong> {applicationForm.fullName || '—'}</div>
                      <div><strong>MSSV:</strong> {applicationForm.studentCode || '—'}</div>
                      <div><strong>Ngày sinh:</strong> {applicationForm.dateOfBirth || '—'}</div>
                      <div><strong>Lớp:</strong> {applicationForm.className || '—'}</div>
                      <div><strong>Khóa học:</strong> {applicationForm.cohortCode || '—'}</div>
                      <div><strong>Ngành:</strong> {applicationForm.majorName || '—'}</div>
                      <div><strong>Khoa/Viện:</strong> {applicationForm.facultyName || '—'}</div>
                      <div><strong>Điện thoại:</strong> {applicationForm.phone || '—'}</div>
                      <div className="sm:col-span-2">
                        <strong>Kết quả học tập:</strong> {applicationForm.academicResult || '—'}
                      </div>
                      <div className="sm:col-span-2">
                        <strong>Kết quả rèn luyện:</strong> {applicationForm.conductResult || '—'}
                      </div>
                      {applicationForm.languageCertificate && (
                        <div className="sm:col-span-2">
                          <strong>Ngoại ngữ:</strong> {applicationForm.languageCertificate}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Submission Method Selection */}
                  {!readOnly && (
                    <div className="rounded-xl border border-[#395ca5]/30 bg-white p-5 space-y-3 shadow-3xs">
                      <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-[#002b6b]">
                        Lựa chọn hình thức nộp hồ sơ
                      </h3>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label
                          className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all ${
                            submissionMethod === 'ONLINE'
                              ? 'border-[#002b6b] bg-[#e9efff]/50 ring-1 ring-[#002b6b]'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="submissionMethod"
                            value="ONLINE"
                            checked={submissionMethod === 'ONLINE'}
                            onChange={() => dispatch({ method: 'ONLINE', type: 'submission_method' })}
                            className="size-4 mt-0.5 text-[#002b6b]"
                          />
                          <div>
                            <span className="font-bold text-xs text-slate-900 block">Nộp trực tuyến (Online)</span>
                            <span className="text-[11px] text-slate-600 block mt-0.5">
                              Hồ sơ và các tệp minh chứng được gửi trực tiếp qua cổng thông tin để Hội đồng xét duyệt.
                            </span>
                          </div>
                        </label>

                        {cycle.allowPaperSubmission ? (
                          <label
                            className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer transition-all ${
                              submissionMethod === 'PAPER'
                                ? 'border-[#002b6b] bg-[#e9efff]/50 ring-1 ring-[#002b6b]'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="radio"
                              name="submissionMethod"
                              value="PAPER"
                              checked={submissionMethod === 'PAPER'}
                              onChange={() => dispatch({ method: 'PAPER', type: 'submission_method' })}
                              className="size-4 mt-0.5 text-[#002b6b]"
                            />
                            <div>
                              <span className="font-bold text-xs text-slate-900 block">
                                Nộp đơn giấy tại Văn phòng Khoa
                              </span>
                              <span className="text-[11px] text-slate-600 block mt-0.5">
                                Điền đơn trên hệ thống, sau đó in đơn đã điền và nộp bản cứng kèm minh chứng tại Khoa.
                              </span>
                            </div>
                          </label>
                        ) : null}
                      </div>

                      {submissionMethod === 'PAPER' && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2">
                          <Printer className="size-4 shrink-0 mt-0.5 text-amber-700" />
                          <div>
                            <p className="font-bold">Lưu ý khi nộp hồ sơ giấy:</p>
                            <p className="mt-0.5">
                              Sau khi nhấn &quot;Nộp hồ sơ&quot;, hồ sơ sẽ chuyển sang trạng thái <strong>Chờ nhận bản giấy</strong>. Bạn cần mang bản in Đơn xin xét tuyển đã ký và các giấy tờ minh chứng đến nộp tại Văn phòng Khoa để cán bộ tiếp nhận và xác nhận.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* If submitted */}
                  {submitted && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 flex items-start gap-3">
                      <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="font-bold text-sm">Hồ sơ đã được nộp thành công!</p>
                        <p className="mt-1">
                          Hình thức nộp: <strong>{application?.submissionMethod === 'PAPER' ? 'Hồ sơ giấy tại Khoa' : 'Trực tuyến'}</strong>
                        </p>
                        {application?.submissionMethod === 'PAPER' && (
                          <p className="mt-1">
                            Trạng thái tiếp nhận bản giấy:{' '}
                            <strong>
                              {application.paperReceivedAt
                                ? `Đã tiếp nhận ngày ${new Date(application.paperReceivedAt).toLocaleDateString('vi-VN')}`
                                : 'Đang chờ tiếp nhận tại Văn phòng Khoa'}
                            </strong>
                          </p>
                        )}
                      </div>
                    </div>
                  )}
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
                            className={`mt-1 text-lg font-bold ${missingMandatory.length ? 'text-[#ba1a1a]' : 'text-[#0b6b3e]'
                              }`}
                          >
                            {missingMandatory.length}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
              {/* Stepper Footer Controls */}
              <footer className="flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  disabled={step === 1}
                  onClick={() => dispatch({ step: step - 1, type: 'step' })}
                  className="border-slate-300"
                >
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại
                </Button>

                {!readOnly && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleSaveDraft()}
                    >
                      {saveDraftMutation.isPending ? (
                        <LoaderCircle className="animate-spin mr-1.5 size-4" />
                      ) : (
                        <Save className="mr-1.5 size-4" />
                      )}
                      Lưu nháp
                    </Button>

                    {application && application.status === 'DRAFT' && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setIsWithdrawModalOpen(true)}
                        className="text-rose-700 border-rose-200 hover:bg-rose-50"
                      >
                        <Trash2 className="mr-1.5 size-4" /> Rút hồ sơ
                      </Button>
                    )}
                  </>
                )}

                <div className="sm:ml-auto flex items-center gap-2">
                  {step < 4 ? (
                    <Button
                      type="button"
                      onClick={() => dispatch({ step: step + 1, type: 'step' })}
                      className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                    >
                      Tiếp tục <ArrowRight className="ml-1.5 size-4" />
                    </Button>
                  ) : !readOnly ? (
                    <Button
                      type="button"
                      disabled={busy || missingMandatory.length > 0}
                      onClick={() => void handleSubmit()}
                      className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                    >
                      {submitMutation.isPending ? (
                        <LoaderCircle className="animate-spin mr-1.5 size-4" />
                      ) : (
                        <Send className="mr-1.5 size-4" />
                      )}
                      Nộp hồ sơ xét tuyển
                    </Button>
                  ) : null}
                </div>
              </footer>
            </div>
          )}
        </div>

        {/* Withdraw Draft Confirmation Modal */}
        <ConfirmationModal
          isOpen={isWithdrawModalOpen}
          onClose={() => setIsWithdrawModalOpen(false)}
          onConfirm={() => withdrawMutation.mutate()}
          isLoading={withdrawMutation.isPending}
          variant="danger"
          title="Rút hồ sơ nháp?"
          description="Thao tác này sẽ hủy hồ sơ nháp hiện tại của bạn trong đợt xét tuyển này. Bạn vẫn có thể đăng ký lại sau."
          confirmText="Xác nhận rút hồ sơ"
        />
      </div>
    </div>
  );
}
