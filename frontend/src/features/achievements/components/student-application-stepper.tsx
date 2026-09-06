'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronUp,
  Clock,
  Eye,
  FileText,
  ListChecks,
  LoaderCircle,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useMemo, useReducer, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import {
  reapplyApplication,
  saveApplicationDraft,
  submitApplication,
  withdrawApplication,
} from '@/features/achievements/api/achievements.api';
import {
  type ApplicationFormData,
  ApplicationFormFields,
} from '@/features/achievements/components/application-form-fields';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import {
  type CriterionEntryState,
  StudentCriterionDeclarationCard,
} from '@/features/achievements/components/student-criterion-declaration-card';
import {
  achievementQueryKeys,
  admissionCycleQueryOptions,
  applicationFormPrefillQueryOptions,
  myAchievementsQueryOptions,
  myApplicationQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type {
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface ApplicationScreenState {
  applicationForm: Partial<ApplicationFormData>;
  entries: Record<string, CriterionEntryState[]>;
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  step: number;
  submissionMethod: 'ONLINE' | 'PAPER';
}

type ApplicationScreenAction =
  | { application: StudentApplication; type: 'initialize' }
  | { criterionCode: string; entry: CriterionEntryState; type: 'add_entry' }
  | { criterionCode: string; entryId: string; patch: Partial<CriterionEntryState>; type: 'update_entry' }
  | { criterionCode: string; entryId: string; type: 'delete_entry' }
  | { field: keyof ApplicationFormData; type: 'form_field'; value: unknown }
  | { form: Partial<ApplicationFormData>; type: 'form_prefill' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { method: 'ONLINE' | 'PAPER'; type: 'submission_method' }
  | { step: number; type: 'step' };

const initialScreenState: ApplicationScreenState = {
  applicationForm: {},
  entries: {},
  initialized: false,
  message: null,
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
      const entriesMap: Record<string, CriterionEntryState[]> = {};
      if (app.entries && Array.isArray(app.entries)) {
        for (const entry of app.entries) {
          const list = entriesMap[entry.criterionCode] ?? [];
          list.push({
            id: entry.id,
            criterionCode: entry.criterionCode,
            sourceAchievementId: entry.sourceAchievementId,
            attributes: entry.attributes ?? {},
            fileIds: entry.fileIds ?? [],
          });
          entriesMap[entry.criterionCode] = list;
        }
      }
      const isSubmitted = Boolean(app.status && app.status !== 'DRAFT');
      return {
        ...state,
        applicationForm:
          (app.applicationForm as Partial<ApplicationFormData>) || state.applicationForm,
        entries: entriesMap,
        initialized: true,
        step: isSubmitted ? 3 : state.step,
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
    case 'add_entry': {
      const list = state.entries[action.criterionCode] ?? [];
      return {
        ...state,
        entries: {
          ...state.entries,
          [action.criterionCode]: [...list, action.entry],
        },
      };
    }
    case 'update_entry': {
      const list = state.entries[action.criterionCode] ?? [];
      return {
        ...state,
        entries: {
          ...state.entries,
          [action.criterionCode]: list.map((item) =>
            item.id === action.entryId ? { ...item, ...action.patch } : item,
          ),
        },
      };
    }
    case 'delete_entry': {
      const list = state.entries[action.criterionCode] ?? [];
      return {
        ...state,
        entries: {
          ...state.entries,
          [action.criterionCode]: list.filter((item) => item.id !== action.entryId),
        },
      };
    }
    case 'submission_method':
      return { ...state, submissionMethod: action.method };
    case 'step':
      return { ...state, step: Math.max(1, Math.min(3, action.step)) };
  }
}

const STEP_LABELS = ['Đơn xin xét tuyển', 'Khai báo theo tiêu chí', 'Kiểm tra và nộp'];

interface CriterionConstraintInfo {
  description: string;
  items: Array<{ label: string; value: string }>;
  evidence: string;
}

function getCriterionConstraints(criterion: {
  code: string;
  name: string;
  condition: string;
  evidence: string;
  isMandatory: boolean;
  requiresStudentSelection: boolean;
}): CriterionConstraintInfo {
  const norm = (criterion.code || '').toUpperCase();
  const cond = criterion.condition || '';

  if (norm.includes('GPA')) {
    return {
      description:
        'Yêu cầu điểm trung bình tích lũy học tập (GPA) đạt chuẩn tối thiểu của chương trình KSTN.',
      items: [
        {
          label: 'GPA tối thiểu yêu cầu',
          value: cond.includes('≥') ? cond : 'GPA ≥ 3.20 (Thang điểm 4.0)',
        },
        {
          label: 'Học lực tương ứng',
          value: 'Xếp loại Giỏi (GPA ≥ 3.20) hoặc Xuất sắc (GPA ≥ 3.60)',
        },
        {
          label: 'Phạm vi tính điểm',
          value: 'Điểm trung bình tích lũy toàn khóa tính đến thời điểm xét tuyển',
        },
      ],
      evidence: 'Bảng điểm tích lũy học tập chính thức có xác nhận từ Phòng Đào tạo / Nhà trường.',
    };
  }

  if (norm.includes('LANGUAGE')) {
    return {
      description:
        'Yêu cầu chứng chỉ năng lực ngoại ngữ quốc tế hoặc chuẩn quốc gia theo khung tham chiếu CEFR.',
      items: [
        { label: 'Trình độ tối thiểu', value: 'Tối thiểu từ B1 hoặc B2 (tùy theo năm tuyển sinh)' },
        {
          label: 'Các chứng chỉ được công nhận',
          value:
            'IELTS (≥ 5.5 - 6.5) · TOEIC (L&R ≥ 600 - 785) · VSTEP (B1 / B2 / C1) · TOEFL iBT · Cambridge (PET / FCE) · HSK · JLPT · TOPIK',
        },
        {
          label: 'Thời hạn hiệu lực',
          value: 'Còn trong thời hạn 02 năm tính đến ngày nộp hồ sơ xét tuyển',
        },
      ],
      evidence:
        'Bản scan/ảnh chụp chứng chỉ ngoại ngữ gốc còn thời hạn, có mã tra cứu kết quả trực tuyến.',
    };
  }

  if (norm.includes('PUBLICATION')) {
    return {
      description: 'Yêu cầu về công bố bài báo hoặc công trình nghiên cứu khoa học chuyên ngành.',
      items: [
        {
          label: 'Cấp độ công bố',
          value:
            'Tạp chí quốc tế (ISI/Scopus), Tạp chí trong nước có chỉ số ISSN, Kỷ yếu hội nghị khoa học',
        },
        {
          label: 'Trạng thái bài báo',
          value:
            'Đã xuất bản chính thức (Published) hoặc có Thư chấp nhận đăng chính thức (Accepted)',
        },
        {
          label: 'Vai trò tác giả',
          value: 'Tác giả chính (First author), tác giả liên hệ hoặc đồng tác giả',
        },
      ],
      evidence:
        'Trang bìa, mục lục tạp chí/kỷ yếu hội thảo và bản toàn văn bài báo kèm giấy xác nhận đăng.',
    };
  }

  if (norm.includes('COMPETITION') || norm.includes('AWARD')) {
    return {
      description:
        'Quy định về các giải thưởng học thuật, cuộc thi nghiên cứu và lập trình công nghệ.',
      items: [
        {
          label: 'Hạng giải công nhận',
          value: 'Giải Nhất, Giải Nhì, Giải Ba, Khuyến khích hoặc Huy chương Vàng, Bạc, Đồng',
        },
        {
          label: 'Cấp tổ chức',
          value: 'Cấp Khoa, Cấp Trường, Cấp Thành phố/Tỉnh, Cấp Quốc gia hoặc Quốc tế',
        },
        {
          label: 'Lĩnh vực cuộc thi',
          value: 'Olympic Tin học/Toán, ACM/ICPC, NCKH sinh viên, Cuộc thi học thuật chuyên ngành',
        },
      ],
      evidence:
        'Giấy khen, Bằng khen, Giấy chứng nhận đạt giải của Ban tổ chức hoặc Quyết định khen thưởng.',
    };
  }

  if (norm.includes('CREDIT')) {
    return {
      description: 'Quy định về tiến độ tích lũy số tín chỉ và điều kiện không nợ môn học.',
      items: [
        {
          label: 'Số tín chỉ đạt tối thiểu',
          value: cond.includes('tín chỉ') ? cond : 'Tích lũy từ 30 tín chỉ trở lên',
        },
        {
          label: 'Tín chỉ không đạt (nợ môn)',
          value: '0 tín chỉ (Không nợ môn / không có môn học chưa hoàn thành)',
        },
      ],
      evidence:
        'Bảng điểm tích lũy thể hiện đầy đủ số tín chỉ đã học và trạng thái đạt/chưa đạt của từng học phần.',
    };
  }

  if (norm.includes('CONDUCT')) {
    return {
      description:
        'Quy định về kết quả rèn luyện và ý thức kỷ luật của sinh viên trong suốt quá trình học.',
      items: [
        {
          label: 'Điểm rèn luyện tối thiểu',
          value: 'Điểm ĐRL ≥ 80 điểm (Xếp loại Tốt hoặc Xuất sắc)',
        },
        {
          label: 'Kỷ luật',
          value: 'Không vi phạm quy chế học vụ và không bị kỷ luật từ mức Khiển trách trở lên',
        },
      ],
      evidence: 'Bảng điểm rèn luyện hoặc Giấy xác nhận điểm rèn luyện do Khoa / Phòng CTSV cấp.',
    };
  }

  if (norm.includes('TRAINING')) {
    return {
      description:
        'Yêu cầu về việc tham gia các khóa học, chứng chỉ bồi dưỡng chuyên môn kỹ thuật.',
      items: [
        { label: 'Thời lượng đào tạo tối thiểu', value: 'Tối thiểu từ 30 đến 40 giờ học' },
        {
          label: 'Đơn vị tổ chức',
          value: 'Doanh nghiệp công nghệ, Viện nghiên cứu hoặc Trung tâm đào tạo uy tín',
        },
      ],
      evidence:
        'Chứng nhận hoàn thành khóa học (Certificate of Completion) có xác nhận của đơn vị đào tạo.',
    };
  }

  if (norm.includes('ACTIVITY')) {
    return {
      description:
        'Quy định về tham gia các hoạt động tình nguyện, phong trào thanh niên và công tác xã hội.',
      items: [
        {
          label: 'Cấp tổ chức',
          value: 'Cấp Khoa, Cấp Trường hoặc các tổ chức xã hội được công nhận',
        },
        {
          label: 'Loại hình hoạt động',
          value:
            'Chiến dịch tình nguyện, Tiếp sức mùa thi, Hiến máu nhân đạo, Phong trào Đoàn - Hội',
        },
      ],
      evidence:
        'Giấy chứng nhận tham gia tình nguyện, Giấy khen phong trào hoặc Sổ theo dõi hoạt động Đoàn - Hội.',
    };
  }

  return {
    description: cond || 'Yêu cầu sinh viên đáp ứng đầy đủ các tiêu chuẩn quy định của tiêu chí.',
    items: [
      { label: 'Điều kiện yêu cầu', value: cond || 'Theo quy định của chương trình KSTN' },
      { label: 'Tính chất tiêu chí', value: criterion.isMandatory ? 'Bắt buộc' : 'Tùy chọn' },
    ],
    evidence: criterion.evidence || 'Nộp các văn bản, giấy chứng nhận hoặc bảng điểm hợp lệ.',
  };
}

export function StudentApplicationStepper({
  cycleId,
  achievements,
  initialTab = 'CRITERIA_INFO',
  onApplicationChanged,
  onClose,
}: {
  achievements: StudentAchievement[];
  cycleId: string;
  initialTab?: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  onApplicationChanged: () => Promise<void>;
  onClose?: () => void;
}) {
  const queryClient = useQueryClient();
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId));
  const applicationQuery = useQuery(myApplicationQueryOptions(cycleId));
  const prefillQuery = useQuery(applicationFormPrefillQueryOptions(cycleId));
  const myAchievementsQuery = useQuery(myAchievementsQueryOptions(true));
  const profileQuery = useQuery(myProfileQueryOptions(true));
  const effectiveAchievements = myAchievementsQuery.data ?? achievements;
  const studentProfile = profileQuery.data ?? null;

  const hasPhone = Boolean(studentProfile?.phone?.trim());
  const hasDob = Boolean(studentProfile?.dateOfBirth?.trim());
  // Tạm thời ẩn kiểm tra thông tin cá nhân theo yêu cầu
  const SHOW_PROFILE_CHECK = false;
  const isProfileComplete = SHOW_PROFILE_CHECK ? hasPhone && hasDob : true;

  const [screen, dispatch] = useReducer(applicationScreenReducer, initialScreenState);
  const [activeTab, setActiveTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>(initialTab);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [expandedCriteria, setExpandedCriteria] = useState<Record<string, boolean>>({});
  const [showFormErrors, setShowFormErrors] = useState(false);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  const cycle = cycleQuery.data ?? null;
  const application = applicationQuery.data ?? null;
  const prefill = prefillQuery.data ?? null;
  const { applicationForm, entries, message, step, submissionMethod } = screen;

  const payloadEntries = useMemo(() => {
    return Object.values(entries)
      .flat()
      .map((e) => ({
        id: e.id,
        criterionCode: e.criterionCode,
        sourceAchievementId: e.sourceAchievementId ?? undefined,
        attributes: e.attributes,
        fileIds: e.fileIds,
      }));
  }, [entries]);

  const saveDraftMutation = useMutation({
    mutationFn: (input: {
      applicationForm?: Record<string, unknown>;
      entries: typeof payloadEntries;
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
      entries: typeof payloadEntries;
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

  const reapplyMutation = useMutation({
    mutationFn: () => reapplyApplication(cycleId),
    onSuccess: (updated) => {
      queryClient.setQueryData(achievementQueryKeys.application(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.applications() });
      void onApplicationChanged();
      notification.success('Hồ sơ đã được mở lại để bạn cập nhật và đăng ký xét tuyển.');
      setActiveTab('APPLY_STEPPER');
      dispatch({ application: updated, type: 'initialize' });
      dispatch({ step: 1, type: 'step' });
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể xét tuyển lại.' }));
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
    }
  }, [application, screen.initialized]);

  // Apply prefill once prefill data arrives and if fields are not filled
  useEffect(() => {
    if (
      prefill &&
      screen.initialized &&
      (!applicationForm.fullName || !applicationForm.studentCode)
    ) {
      const prefilled: Partial<ApplicationFormData> = {};
      (Object.keys(prefill) as Array<keyof typeof prefill>).forEach((k) => {
        if (prefill[k]?.value !== null && prefill[k]?.value !== undefined) {
          (prefilled as any)[k] = prefill[k].value;
        }
      });

      // Nếu ngành đang gán từ đợt tuyển là "Kỹ thuật phần mềm" hoặc sinh viên học lớp DHKTPM,
      // theo cơ cấu đào tạo thì Ngành của sinh viên là "Công nghệ thông tin", Chuyên ngành là "Kỹ thuật phần mềm"
      if (
        (prefilled.majorName === 'Kỹ thuật phần mềm' || prefilled.className?.includes('KTPM')) &&
        !prefilled.specialization
      ) {
        prefilled.majorName = 'Công nghệ thông tin';
        prefilled.specialization = 'Kỹ thuật phần mềm';
      }

      dispatch({ form: prefilled, type: 'form_prefill' });
    }
  }, [prefill, screen.initialized, applicationForm.fullName, applicationForm.studentCode]);

  const expired = cycle ? Date.now() > new Date(cycle.applicationEndAt).getTime() : false;
  const isSupplementMode = application?.status === 'NEEDS_SUPPLEMENT';
  const isRejected = application?.status === 'REJECTED' || application?.result === 'NOT_ADMITTED';
  const isDraft = application?.status === 'DRAFT';
  const isUnderReview = application?.status === 'UNDER_REVIEW';
  const isResubmitted = application?.status === 'RESUBMITTED';
  const submitted = Boolean(application && !isDraft && !isSupplementMode && !isRejected);
  const readOnly = expired || submitted || isRejected;

  const mandatoryStudentCriteria = useMemo(() => {
    if (!cycle) {
      return [];
    }
    return cycle.criteria.filter((c) => c.isMandatory);
  }, [cycle]);

  const missingMandatory = useMemo(() => {
    return mandatoryStudentCriteria.filter(
      (criterion) => !(entries[criterion.code]?.length > 0),
    );
  }, [mandatoryStudentCriteria, entries]);

  const entryValidationErrors = useMemo(() => {
    const errMap: Record<string, Record<string, Record<string, string>>> = {};
    if (!cycle) {
      return errMap;
    }

    for (const crit of cycle.criteria) {
      const list = entries[crit.code] ?? [];
      const critErrors: Record<string, Record<string, string>> = {};
      for (const entry of list) {
        const eErr: Record<string, string> = {};
        for (const field of crit.inputSchema ?? []) {
          if (field.required) {
            const val = entry.attributes[field.key];
            if (val === undefined || val === null || String(val).trim() === '') {
              eErr[field.key] = `Vui lòng điền ${field.label.toLowerCase()}`;
            }
          }
        }
        if (Object.keys(eErr).length > 0) {
          critErrors[entry.id] = eErr;
        }
      }
      if (Object.keys(critErrors).length > 0) {
        errMap[crit.code] = critErrors;
      }
    }
    return errMap;
  }, [cycle, entries]);

  const onlineFilesMissing = useMemo(() => {
    if (submissionMethod !== 'ONLINE') {
      return [];
    }
    const missing: string[] = [];
    if (!cycle) {
      return missing;
    }
    for (const crit of cycle.criteria) {
      const list = entries[crit.code] ?? [];
      for (const entry of list) {
        if (!entry.fileIds || entry.fileIds.length === 0) {
          missing.push(crit.name);
          break;
        }
      }
    }
    return missing;
  }, [cycle, entries, submissionMethod]);

  const derivedSelections = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const [code, list] of Object.entries(entries)) {
      const ids = list
        .map((e) => e.sourceAchievementId)
        .filter((id): id is string => Boolean(id));
      map[code] = ids;
    }
    return map;
  }, [entries]);

  const getStep1MissingFields = () => {
    const missing: string[] = [];
    if (!applicationForm.fullName?.trim()) {
      missing.push('Họ và tên');
    }
    if (!applicationForm.dateOfBirth?.trim()) {
      missing.push('Ngày sinh');
    }
    if (!applicationForm.studentCode?.trim()) {
      missing.push('MSSV');
    }
    if (!applicationForm.className?.trim()) {
      missing.push('Lớp');
    }
    if (!applicationForm.cohortCode?.trim()) {
      missing.push('Khóa học');
    }
    if (!applicationForm.majorName?.trim()) {
      missing.push('Ngành');
    }
    if (!applicationForm.facultyName?.trim()) {
      missing.push('Khoa / Viện');
    }
    if (!applicationForm.commitmentAccepted) {
      missing.push('Cam kết tính trung thực');
    }
    return missing;
  };

  const isStep1Complete = useMemo(() => {
    return Boolean(
      applicationForm.fullName?.trim() &&
      applicationForm.dateOfBirth?.trim() &&
      applicationForm.studentCode?.trim() &&
      applicationForm.className?.trim() &&
      applicationForm.cohortCode?.trim() &&
      applicationForm.majorName?.trim() &&
      applicationForm.facultyName?.trim() &&
      applicationForm.commitmentAccepted,
    );
  }, [applicationForm]);

  const isStep2Complete = useMemo(() => {
    return missingMandatory.length === 0 && Object.keys(entryValidationErrors).length === 0;
  }, [missingMandatory, entryValidationErrors]);

  const handleNext = () => {
    if (step === 1) {
      const missing = getStep1MissingFields();
      if (missing.length > 0) {
        setShowFormErrors(true);
        notification.error(`Vui lòng hoàn thiện các mục bắt buộc: ${missing.join(', ')}.`);
        return;
      }
      setShowFormErrors(false);
      dispatch({ step: 2, type: 'step' });
      return;
    }
    if (step === 2) {
      if (missingMandatory.length > 0) {
        notification.error(
          `Vui lòng khai báo các tiêu chí bắt buộc: ${missingMandatory.map((c) => c.name).join(', ')}.`,
        );
        return;
      }
      dispatch({ step: 3, type: 'step' });
    }
  };

  async function handleSaveDraft() {
    dispatch({ message: null, type: 'message' });
    try {
      await saveDraftMutation.mutateAsync({
        applicationForm: applicationForm as Record<string, unknown>,
        entries: payloadEntries,
        submissionMethod,
      });
      dispatch({
        message: {
          error: false,
          text: 'Đã lưu hồ sơ nháp và thông tin khai báo thành công.',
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
    if (!isStep1Complete) {
      setShowFormErrors(true);
      dispatch({
        message: {
          error: true,
          text: 'Vui lòng hoàn thiện tất cả các trường thông tin bắt buộc (*) và xác nhận cam kết trong Đơn xin xét tuyển (Bước 1).',
        },
        type: 'message',
      });
      dispatch({ step: 1, type: 'step' });
      notification.error('Vui lòng hoàn thiện tất cả thông tin bắt buộc trong Đơn xin xét tuyển.');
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
      dispatch({ step: 2, type: 'step' });
      notification.error(
        `Còn thiếu tiêu chí bắt buộc: ${missingMandatory.map((item) => item.name).join(', ')}.`,
      );
      return;
    }

    if (Object.keys(entryValidationErrors).length > 0) {
      dispatch({
        message: {
          error: true,
          text: 'Một số mục khai báo còn thiếu thông tin bắt buộc. Vui lòng kiểm tra lại Bước 2.',
        },
        type: 'message',
      });
      dispatch({ step: 2, type: 'step' });
      notification.error('Một số mục khai báo còn thiếu thông tin bắt buộc.');
      return;
    }

    if (onlineFilesMissing.length > 0) {
      dispatch({
        message: {
          error: true,
          text: `Các tiêu chí sau còn thiếu tệp minh chứng khi nộp trực tuyến: ${onlineFilesMissing.join(', ')}.`,
        },
        type: 'message',
      });
      dispatch({ step: 2, type: 'step' });
      notification.error('Mỗi mục khai báo cần có ít nhất 1 tệp minh chứng khi nộp trực tuyến.');
      return;
    }

    dispatch({ message: null, type: 'message' });
    try {
      await submitMutation.mutateAsync({
        applicationForm: applicationForm as Record<string, unknown>,
        entries: payloadEntries,
        submissionMethod,
      });
      dispatch({ step: 3, type: 'step' });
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
  const busy =
    saveDraftMutation.isPending || submitMutation.isPending || withdrawMutation.isPending;

  if (loading || !cycle) {
    return (
      <div className="space-y-4">
        {onClose && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            className="-ml-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#002b6b] hover:bg-[#e9efff]"
          >
            <ArrowLeft className="size-4" />
            Quay lại danh sách đợt xét tuyển
          </Button>
        )}
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <ApplicationSkeleton />
        </div>
      </div>
    );
  }

  const mandatoryCount = cycle.criteria.filter((item) => item.isMandatory).length;

  return (
    <div className="animate-in fade-in space-y-4 duration-150">
      {onClose && (
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          className="-ml-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[#002b6b] hover:bg-[#e9efff]"
        >
          <ArrowLeft className="size-4" />
          Quay lại danh sách đợt xét tuyển
        </Button>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Page Header */}
        <div className="border-b border-slate-200 bg-slate-50/70 p-6 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
                  Đợt {cycle.roundNumber} {cycle.roundNumber > 1 ? '(Bổ sung)' : ''}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    expired
                      ? 'border border-rose-200 bg-rose-50 text-rose-700'
                      : isSupplementMode
                        ? 'border border-orange-300 bg-orange-50 text-orange-700'
                        : isRejected
                          ? 'border border-rose-200 bg-rose-50 text-rose-700'
                          : isResubmitted
                            ? 'border border-blue-200 bg-blue-50 text-blue-700'
                            : isUnderReview
                              ? 'border border-indigo-200 bg-indigo-50 text-indigo-700'
                              : submitted
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                : isDraft
                                  ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                  : 'border border-blue-200 bg-blue-50 text-blue-700'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      expired
                        ? 'bg-rose-500'
                        : isSupplementMode
                          ? 'animate-pulse bg-orange-500'
                          : isRejected
                            ? 'bg-rose-500'
                            : isResubmitted
                              ? 'bg-blue-500'
                              : isUnderReview
                                ? 'animate-pulse bg-indigo-500'
                                : submitted
                                  ? 'bg-emerald-500'
                                  : isDraft
                                    ? 'bg-amber-500'
                                    : 'bg-blue-500'
                    }`}
                  />
                  {expired
                    ? 'Đã hết hạn'
                    : isSupplementMode
                      ? 'Cần bổ sung hồ sơ'
                      : isRejected
                        ? 'Hồ sơ không đạt'
                        : isResubmitted
                          ? 'Đã nộp lại bổ sung'
                          : isUnderReview
                            ? 'Đang xét duyệt'
                            : submitted
                              ? 'Đã nộp hồ sơ'
                              : isDraft
                                ? 'Đang soạn nháp'
                                : 'Đang nhận hồ sơ'}
                </span>
              </div>

              <h2
                id="cycle-page-title"
                className="mt-3 font-[family-name:var(--font-hanken)] text-2xl font-bold text-slate-900"
              >
                {cycle.name}
              </h2>

              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="size-3.5 text-slate-400" />
                <span>
                  Thời gian nhận hồ sơ:{' '}
                  <strong className="text-slate-700">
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
                </span>
              </p>
            </div>

            {/* Top-Right Action Area */}
            <div className="flex shrink-0 items-center gap-3">
              {SHOW_PROFILE_CHECK && profileQuery.isLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <LoaderCircle className="size-4 animate-spin" /> Đang kiểm tra thông tin...
                </div>
              ) : SHOW_PROFILE_CHECK && !isProfileComplete ? (
                <div className="flex flex-col items-start gap-1.5 sm:items-end">
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                    <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
                    <span>Chưa đủ thông tin cá nhân</span>
                  </div>
                  <Link href="/dashboard/profile">
                    <Button
                      size="sm"
                      className="cursor-pointer bg-amber-600 font-semibold text-white shadow-xs hover:bg-amber-700"
                    >
                      <User className="mr-1.5 size-4" /> Cập nhật thông tin ngay
                    </Button>
                  </Link>
                </div>
              ) : activeTab === 'CRITERIA_INFO' ? (
                <div className="flex flex-wrap items-center gap-2">
                  {isRejected ? (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => setActiveTab('APPLY_STEPPER')}
                        className="cursor-pointer border-slate-300 font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
                      >
                        <Eye className="mr-1.5 size-4 text-[#002b6b]" /> Xem kết quả hồ sơ
                      </Button>
                      {!expired && (
                        <Button
                          disabled={reapplyMutation.isPending}
                          onClick={() => reapplyMutation.mutate()}
                          className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
                        >
                          {reapplyMutation.isPending ? (
                            <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                          ) : (
                            <RotateCcw className="mr-1.5 size-4" />
                          )}
                          Xét tuyển lại
                        </Button>
                      )}
                    </>
                  ) : (
                    <Button
                      onClick={() => setActiveTab('APPLY_STEPPER')}
                      className={`cursor-pointer font-semibold text-white shadow-xs ${
                        isSupplementMode
                          ? 'bg-orange-600 hover:bg-orange-700'
                          : 'bg-[#002b6b] hover:bg-[#1a428a]'
                      }`}
                    >
                      {isSupplementMode ? (
                        <>
                          <FileText className="mr-2 size-4" /> Bổ sung hồ sơ
                        </>
                      ) : submitted ? (
                        <>
                          <Send className="mr-2 size-4" /> Xem hồ sơ đã nộp
                        </>
                      ) : application ? (
                        <>
                          <Send className="mr-2 size-4" /> Tiếp tục nộp hồ sơ
                        </>
                      ) : (
                        <>
                          <Send className="mr-2 size-4" /> Nộp hồ sơ xét tuyển
                        </>
                      )}
                    </Button>
                  )}
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setActiveTab('CRITERIA_INFO')}
                  className="cursor-pointer border-slate-300 font-semibold text-slate-700 shadow-xs hover:bg-slate-100"
                >
                  <BookOpen className="mr-2 size-4 text-[#002b6b]" />
                  Xem danh sách tiêu chí
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Page Body */}
        <div className="p-6 sm:p-7">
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

              {/* Criteria Cards Grid */}
              <div>
                <h3 className="text-sm font-bold tracking-wider text-slate-500 uppercase">
                  Danh sách các tiêu chí đánh giá
                </h3>
                <div className="mt-3 grid gap-3">
                  {cycle.criteria.map((criterion, idx) => {
                    const isExpanded = Boolean(expandedCriteria[criterion.code]);
                    return (
                      <div
                        key={criterion.code}
                        className={`shadow-3xs rounded-xl border bg-white p-4 transition-all duration-200 ${
                          isExpanded
                            ? 'border-[#002b6b]/40 shadow-xs ring-1 ring-[#002b6b]/20'
                            : 'border-slate-200 hover:border-[#395ca5]/40 hover:shadow-2xs'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-6 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                              {idx + 1}
                            </span>
                            <h4 className="text-sm font-semibold text-slate-900">
                              {criterion.name}
                            </h4>
                            {criterion.isMandatory ? (
                              <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                Bắt buộc
                              </span>
                            ) : (
                              <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                Tùy chọn
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCriteria((prev) => ({
                                  ...prev,
                                  [criterion.code]: !prev[criterion.code],
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-all ${
                                isExpanded
                                  ? 'border-[#002b6b] bg-[#002b6b] text-white shadow-2xs'
                                  : 'border-slate-200 bg-white text-[#002b6b] hover:border-[#002b6b] hover:bg-[#e9efff]'
                              }`}
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="size-3.5" /> Thu gọn
                                </>
                              ) : (
                                <>
                                  <Eye className="size-3.5" /> Xem chi tiết
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Expandable Details Panel */}
                        {isExpanded &&
                          (() => {
                            const constraints = getCriterionConstraints(criterion);
                            return (
                              <div className="animate-in fade-in mt-3.5 space-y-3.5 border-t border-slate-100 pt-3.5 text-xs duration-200">
                                <p className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 leading-relaxed text-slate-600 italic">
                                  💡 {constraints.description}
                                </p>

                                {/* Constraints Grid */}
                                <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                                  <h5 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#002b6b] uppercase">
                                    <ListChecks className="size-3.5" /> Điều kiện & Yêu cầu cụ thể
                                  </h5>
                                  <div className="grid gap-2 pt-1 sm:grid-cols-2">
                                    {constraints.items.map((item) => (
                                      <div
                                        key={item.label}
                                        className="shadow-3xs rounded-lg border border-blue-100/80 bg-white p-2.5"
                                      >
                                        <span className="block text-[11px] font-semibold text-slate-500">
                                          {item.label}
                                        </span>
                                        <span className="mt-0.5 block leading-snug font-bold text-slate-900">
                                          {item.value}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Evidence Requirement */}
                                <div className="shadow-3xs space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5">
                                  <h5 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-800 uppercase">
                                    <FileText className="size-3.5 text-[#002b6b]" /> Hồ sơ minh
                                    chứng cần nộp
                                  </h5>
                                  <p className="pl-5 leading-relaxed text-slate-700">
                                    {constraints.evidence}
                                  </p>
                                  <p className="pt-0.5 pl-5 text-[11px] text-slate-500">
                                    {criterion.requiresStudentSelection
                                      ? '✓ Sinh viên tự tải tệp minh chứng lên Kho thành tích để đối chiếu khi nộp hồ sơ.'
                                      : '✓ Dữ liệu do IUH tự động liên kết và đối soát, sinh viên không cần tải tệp thủ công.'}
                                  </p>
                                </div>
                              </div>
                            );
                          })()}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Application Stepper Form (3 Steps) */
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveTab('CRITERIA_INFO')}
                  className="-ml-2 cursor-pointer text-xs font-semibold text-[#002b6b] hover:bg-[#e9efff]"
                >
                  <ArrowLeft className="mr-1.5 size-3.5" />
                  Quay lại xem thông tin & tiêu chí ({cycle.criteria.length})
                </Button>
              </div>

              {expired && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-lg border border-[#ffb4ab] bg-[#ffdad6] p-3 text-sm text-[#93000a]"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
                  Đợt xét tuyển đã kết thúc thời gian đăng ký. Hồ sơ được chuyển sang chế độ chỉ
                  xem.
                </div>
              )}

              {isSupplementMode && !expired && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-lg border border-orange-300 bg-orange-50 p-3.5 text-sm text-orange-900"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-orange-600" />
                  <div>
                    <span className="font-semibold">
                      Hồ sơ được yêu cầu bổ sung thông tin hoặc minh chứng:
                    </span>{' '}
                    Vui lòng cập nhật các trường thông tin hoặc bổ sung minh chứng cần thiết, sau đó
                    bấm <strong>Nộp lại hồ sơ bổ sung</strong> ở bước 3.
                    {application?.reviewerComment && (
                      <div className="mt-2 rounded-lg border border-orange-200 bg-white/80 p-2.5 text-xs text-orange-950">
                        <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {isRejected && (
                <div
                  role="alert"
                  className="flex gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-900"
                >
                  <AlertCircle aria-hidden="true" className="size-5 shrink-0 text-rose-600" />
                  <div className="flex-1">
                    <span className="font-semibold">Hồ sơ xét tuyển không đạt yêu cầu:</span> Hồ sơ
                    của bạn không đạt điều kiện xét tuyển ở đợt này. Bạn có thể xét tuyển lại trong
                    thời gian nhận hồ sơ hoặc theo dõi các đợt xét tuyển tiếp theo.
                    {application?.reviewerComment && (
                      <div className="mt-2 rounded-lg border border-rose-200 bg-white/80 p-2.5 text-xs text-rose-950">
                        <strong>Nhận xét từ Hội đồng:</strong> {application.reviewerComment}
                      </div>
                    )}
                    {!expired && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={reapplyMutation.isPending}
                          onClick={() => reapplyMutation.mutate()}
                          className="cursor-pointer bg-rose-700 font-semibold text-white shadow-xs hover:bg-rose-800"
                        >
                          {reapplyMutation.isPending ? (
                            <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                          ) : (
                            <RotateCcw className="mr-1.5 size-4" />
                          )}
                          Xét tuyển lại đợt này
                        </Button>
                        <span className="text-xs text-rose-700">
                          (Nhấn để làm mới hồ sơ và nộp lại)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {submitted && !isRejected && !isSupplementMode && !expired && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900"
                >
                  <CheckCircle2 className="size-4 shrink-0 text-[#002b6b]" />
                  <span>
                    Bạn đang xem lại hồ sơ đã nộp thành công (chế độ chỉ xem). Hồ sơ đã được ghi
                    nhận và không thể chỉnh sửa trừ khi có yêu cầu bổ sung từ Hội đồng xét tuyển.
                  </span>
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

              {/* BƯỚC 1: Đơn xin xét tuyển */}
              {step === 1 && (
                <ApplicationFormFields
                  formData={applicationForm}
                  onChange={(field, val) => {
                    dispatch({ field, type: 'form_field', value: val });
                  }}
                  prefill={prefill}
                  readOnly={readOnly}
                  showValidationErrors={showFormErrors}
                />
              )}

              {/* BƯỚC 2: Khai báo theo tiêu chí */}
              {step === 2 && (
                <div className="space-y-4">
                  {/* Step 2 Overview Banner */}
                  <div className="shadow-3xs flex flex-col justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/90 to-indigo-50/60 p-4 text-xs text-blue-950 sm:flex-row sm:items-center sm:p-5">
                    <div className="space-y-1">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-[#002b6b]">
                        <Sparkles className="size-4 text-[#002b6b]" />
                        {readOnly
                          ? 'Minh chứng đính kèm theo từng tiêu chí'
                          : 'Khai báo thông tin & minh chứng theo tiêu chí'}
                      </h4>
                      <p className="max-w-xl leading-relaxed text-slate-600">
                        {readOnly
                          ? 'Dưới đây là các thông tin và minh chứng đã được khai báo trong hồ sơ xét tuyển đã nộp. Nhấn vào tiêu chí để xem chi tiết.'
                          : 'Khai báo thông tin chi tiết hoặc lấy nhanh từ Kho thành tích cho từng tiêu chí. Các trường có dấu (*) là bắt buộc.'}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="shadow-3xs rounded-xl border border-blue-200/80 bg-white/90 px-3.5 py-2 text-center">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase">
                          Bắt buộc
                        </span>
                        <span
                          className={`text-sm font-bold ${missingMandatory.length === 0 ? 'text-emerald-700' : 'text-amber-700'}`}
                        >
                          {mandatoryStudentCriteria.length - missingMandatory.length} /{' '}
                          {mandatoryStudentCriteria.length}
                        </span>
                      </div>

                      <div className="shadow-3xs rounded-xl border border-blue-200/80 bg-white/90 px-3.5 py-2 text-center">
                        <span className="block text-[10px] font-bold text-slate-500 uppercase">
                          Đã khai báo
                        </span>
                        <span className="text-sm font-bold text-[#002b6b]">
                          {Object.values(entries).filter((list) => list.length > 0).length} /{' '}
                          {cycle.criteria.length} tiêu chí
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Expand / Collapse All Quick Toolbar */}
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-slate-500">
                      Danh sách {cycle.criteria.length} tiêu chí xét tuyển:
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const all: Record<string, boolean> = {};
                          cycle.criteria.forEach((c) => {
                            all[c.code] = true;
                          });
                          setExpandedCriteria(all);
                        }}
                        className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        Mở rộng tất cả
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setExpandedCriteria({})}
                        className="h-7 border-slate-200 px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      >
                        Thu gọn tất cả
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3">
                    {cycle.criteria.map((criterion) => (
                      <StudentCriterionDeclarationCard
                        key={criterion.code}
                        criterion={criterion}
                        availableAchievements={effectiveAchievements}
                        disabled={readOnly}
                        entries={entries[criterion.code] ?? []}
                        errors={entryValidationErrors[criterion.code]}
                        isExpanded={Boolean(expandedCriteria[criterion.code])}
                        onToggleExpand={() =>
                          setExpandedCriteria((prev) => ({
                            ...prev,
                            [criterion.code]: !prev[criterion.code],
                          }))
                        }
                        onAddEntry={(entry) =>
                          dispatch({ criterionCode: criterion.code, entry, type: 'add_entry' })
                        }
                        onUpdateEntry={(entryId, patch) =>
                          dispatch({
                            criterionCode: criterion.code,
                            entryId,
                            patch,
                            type: 'update_entry',
                          })
                        }
                        onDeleteEntry={(entryId) =>
                          dispatch({ criterionCode: criterion.code, entryId, type: 'delete_entry' })
                        }
                        submissionMethod={submissionMethod}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* BƯỚC 3: Kiểm tra và nộp */}
              {step === 3 && (
                <div className="space-y-6">
                  {/* Submission Method Selection */}
                  {!readOnly && cycle.allowPaperSubmission && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                      <h4 className="mb-2 text-xs font-bold tracking-wider text-[#002b6b] uppercase">
                        Hình thức nộp hồ sơ
                      </h4>
                      <div className="grid gap-3 text-xs sm:grid-cols-2">
                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                            submissionMethod === 'ONLINE'
                              ? 'border-[#002b6b] bg-white ring-1 ring-[#002b6b]'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="submissionMethod"
                            value="ONLINE"
                            checked={submissionMethod === 'ONLINE'}
                            onChange={() =>
                              dispatch({ method: 'ONLINE', type: 'submission_method' })
                            }
                            className="mt-0.5"
                          />
                          <div>
                            <span className="block font-semibold text-slate-900">Nộp trực tuyến</span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                              Tải minh chứng trực tiếp lên hệ thống và gửi hồ sơ để hội đồng xét duyệt trực tuyến.
                            </span>
                          </div>
                        </label>

                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                            submissionMethod === 'PAPER'
                              ? 'border-[#002b6b] bg-white ring-1 ring-[#002b6b]'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="submissionMethod"
                            value="PAPER"
                            checked={submissionMethod === 'PAPER'}
                            onChange={() =>
                              dispatch({ method: 'PAPER', type: 'submission_method' })
                            }
                            className="mt-0.5"
                          />
                          <div>
                            <span className="block font-semibold text-slate-900">Nộp bản giấy tại Khoa</span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-slate-500">
                              In đơn và nộp trực tiếp kèm bản sao minh chứng tại Văn phòng Khoa/Viện quản lý.
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Summary of Declared Entries */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-3xs">
                    <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-700 uppercase">
                      <ListChecks className="size-4 text-[#002b6b]" /> Tóm tắt các mục đã khai báo ({payloadEntries.length})
                    </h4>
                    {payloadEntries.length === 0 ? (
                      <p className="text-xs text-slate-500 italic">Chưa có mục khai báo nào.</p>
                    ) : (
                      <div className="space-y-2">
                        {cycle.criteria.map((crit) => {
                          const critEntries = entries[crit.code] ?? [];
                          if (critEntries.length === 0) {
                            return null;
                          }
                          return (
                            <div key={crit.code} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 text-xs">
                              <div className="mb-1.5 flex items-center justify-between font-semibold text-slate-800">
                                <span>{crit.name}</span>
                                <span className="text-[11px] text-slate-500">{critEntries.length} mục</span>
                              </div>
                              <div className="space-y-1 border-l-2 border-blue-200 pl-2">
                                {critEntries.map((e, idx) => (
                                  <div key={e.id} className="flex items-center justify-between text-slate-600">
                                    <span>
                                      #{idx + 1}: {e.sourceAchievementTitle || Object.values(e.attributes).filter(Boolean).slice(0, 2).join(' - ') || 'Mục khai báo'}
                                    </span>
                                    <span className="text-[10px] text-slate-400">
                                      {e.fileIds.length > 0 ? `${e.fileIds.length} tệp minh chứng` : 'Chưa có tệp'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Official KSTN Application Letter Preview (Phụ lục 1) */}
                  <KstnApplicationLetterPreview
                    cycle={cycle}
                    applicationForm={applicationForm}
                    selections={derivedSelections}
                    achievements={effectiveAchievements}
                    submittedAt={application?.submittedAt}
                    readOnly={readOnly}
                  />

                  {/* If submitted */}
                  {submitted && (
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                      <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
                      <div>
                        <p className="text-sm font-bold">Hồ sơ đã được nộp thành công!</p>
                        <p className="mt-1">
                          Hình thức nộp:{' '}
                          <strong>
                            {application?.submissionMethod === 'PAPER'
                              ? 'Hồ sơ giấy tại Khoa'
                              : 'Trực tuyến'}
                          </strong>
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

              {/* Stepper Footer Controls */}
              {(!readOnly || step < 3) && (
                <footer className="flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center">
                  {!readOnly && step > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => dispatch({ step: step - 1, type: 'step' })}
                      className="border-slate-300"
                    >
                      <ArrowLeft className="mr-1.5 size-4" /> Quay lại
                    </Button>
                  )}

                  {!readOnly && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={busy}
                        onClick={() => void handleSaveDraft()}
                      >
                        {saveDraftMutation.isPending ? (
                          <LoaderCircle className="mr-1.5 size-4 animate-spin" />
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
                          className="border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="mr-1.5 size-4" /> Rút hồ sơ
                        </Button>
                      )}
                    </>
                  )}

                  <div className="flex items-center gap-2 sm:ml-auto">
                    {step < 3 ? (
                      <Button
                        type="button"
                        onClick={handleNext}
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
                          <LoaderCircle className="mr-1.5 size-4 animate-spin" />
                        ) : (
                          <Send className="mr-1.5 size-4" />
                        )}
                        {isSupplementMode ? 'Nộp lại hồ sơ bổ sung' : 'Nộp hồ sơ xét tuyển'}
                      </Button>
                    ) : null}
                  </div>
                </footer>
              )}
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
