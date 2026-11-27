'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react';

import { uploadAchievementAttachment } from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  recordPaperApplication,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  ApplicationFormFields,
  RecordPaperApplicationInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { notification } from '@/lib/notification';

export type PaperFieldKey =
  | 'studentCode'
  | 'fullName'
  | 'dateOfBirth'
  | 'placeOfBirth'
  | 'className'
  | 'cohortCode'
  | 'majorName'
  | 'specialization'
  | 'facultyName'
  | 'phone'
  | 'academicResult'
  | 'conductResult'
  | 'languageCertificate'
  | 'academicAchievements'
  | 'commitmentAccepted'
  | 'note';

export type PaperFieldErrors = Partial<Record<PaperFieldKey, string>>;

export interface PaperFormValues {
  studentCode: string;
  fullName: string;
  dateOfBirth: string;
  placeOfBirth: string;
  className: string;
  cohortCode: string;
  majorName: string;
  specialization: string;
  facultyName: string;
  phone: string;
  academicResult: string;
  conductResult: string;
  languageCertificate: string;
  academicAchievements: string;
  commitmentAccepted: boolean;
  note: string;
}

export interface UsePaperApplicationFormArgs {
  cycleId: string;
  defaultCohortCode?: string;
  defaultFacultyName?: string;
  defaultMajorName?: string;
  initialStudentCode?: string;
  isOpen: boolean;
  onClose: () => void;
}

const COHORT_PATTERN = /^K([1-9][0-9]*)$/;
const PHONE_PATTERN = /^[0-9+\s.-]{8,20}$/;

function createInitialValues(args: {
  defaultCohortCode?: string;
  defaultFacultyName?: string;
  defaultMajorName?: string;
  initialStudentCode?: string;
}): PaperFormValues {
  return {
    studentCode: args.initialStudentCode?.trim() ?? '',
    fullName: '',
    dateOfBirth: '',
    placeOfBirth: '',
    className: '',
    cohortCode: args.defaultCohortCode?.trim().toUpperCase() ?? '',
    majorName: args.defaultMajorName?.trim() ?? '',
    specialization: '',
    facultyName: args.defaultFacultyName?.trim() ?? '',
    phone: '',
    academicResult: '',
    conductResult: '',
    languageCertificate: '',
    academicAchievements: '',
    commitmentAccepted: true,
    note: '',
  };
}

function validatePaperForm(values: PaperFormValues): PaperFieldErrors {
  const errors: PaperFieldErrors = {};

  const studentCode = values.studentCode.trim();
  if (!studentCode) {
    errors.studentCode = 'Vui lòng nhập MSSV.';
  } else if (studentCode.length < 3 || studentCode.length > 30) {
    errors.studentCode = 'MSSV phải từ 3 đến 30 ký tự.';
  }

  const fullName = values.fullName.trim();
  if (!fullName) {
    errors.fullName = 'Vui lòng nhập họ và tên.';
  } else if (fullName.length < 2) {
    errors.fullName = 'Họ và tên tối thiểu 2 ký tự.';
  }

  if (!values.dateOfBirth.trim()) {
    errors.dateOfBirth = 'Vui lòng chọn hoặc nhập ngày sinh.';
  }

  if (!values.placeOfBirth.trim()) {
    errors.placeOfBirth = 'Vui lòng nhập nơi sinh.';
  }

  if (!values.className.trim()) {
    errors.className = 'Vui lòng nhập lớp.';
  }

  const normalizedCohort = values.cohortCode.trim().toUpperCase();
  if (!normalizedCohort) {
    errors.cohortCode = 'Vui lòng nhập khóa học (VD: K21).';
  } else if (!COHORT_PATTERN.test(normalizedCohort)) {
    errors.cohortCode = 'Định dạng hợp lệ dạng K19, K20, K21...';
  }

  const phone = values.phone.trim();
  if (!phone) {
    errors.phone = 'Vui lòng nhập số điện thoại.';
  } else if (!PHONE_PATTERN.test(phone)) {
    errors.phone = 'Số điện thoại không hợp lệ (8–20 ký tự số).';
  }

  const majorName = values.majorName.trim();
  if (!majorName) {
    errors.majorName = 'Vui lòng nhập ngành.';
  } else if (majorName.length < 2) {
    errors.majorName = 'Tên ngành tối thiểu 2 ký tự.';
  }

  const facultyName = values.facultyName.trim();
  if (!facultyName) {
    errors.facultyName = 'Vui lòng nhập khoa / viện.';
  } else if (facultyName.length < 2) {
    errors.facultyName = 'Tên khoa / viện tối thiểu 2 ký tự.';
  }

  if (!values.academicResult.trim()) {
    errors.academicResult = 'Vui lòng nhập kết quả học tập.';
  }

  if (!values.conductResult.trim()) {
    errors.conductResult = 'Vui lòng nhập kết quả rèn luyện.';
  }

  if (!values.commitmentAccepted) {
    errors.commitmentAccepted = 'Đơn xin xét tuyển phải có cam kết đã ký từ sinh viên.';
  }

  return errors;
}

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function usePaperApplicationForm({
  cycleId,
  defaultCohortCode,
  defaultFacultyName,
  defaultMajorName,
  initialStudentCode = '',
  isOpen,
  onClose,
}: UsePaperApplicationFormArgs) {
  const queryClient = useQueryClient();

  const [values, setValues] = useState<PaperFormValues>(() =>
    createInitialValues({
      defaultCohortCode,
      defaultFacultyName,
      defaultMajorName,
      initialStudentCode,
    }),
  );
  const [fieldErrors, setFieldErrors] = useState<PaperFieldErrors>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [uploadedAttachmentId, setUploadedAttachmentId] = useState<string | null>(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);

  const resetForm = useCallback(() => {
    setValues(
      createInitialValues({
        defaultCohortCode,
        defaultFacultyName,
        defaultMajorName,
        initialStudentCode,
      }),
    );
    setFieldErrors({});
    setErrorMessage(null);
    setScanFile(null);
    setUploadedAttachmentId(null);
    setIsUploadingFile(false);
  }, [defaultCohortCode, defaultFacultyName, defaultMajorName, initialStudentCode]);

  useEffect(() => {
    if (isOpen) {
      resetForm();
    }
  }, [isOpen, resetForm]);

  const recordMutation = useMutation({
    mutationFn: (input: RecordPaperApplicationInput) => recordPaperApplication(cycleId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.endSummary(cycleId),
      });
      notification.success('Đã tiếp nhận và ghi nhận hồ sơ giấy thành công.');
      onClose();
    },
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
  });

  const setField = useCallback(
    <K extends keyof PaperFormValues>(key: K, value: PaperFormValues[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }));
      setFieldErrors((prev) => {
        if (!prev[key]) {
          return prev;
        }
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setErrorMessage(null);
    },
    [],
  );

  const handleFileChange = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) {
      return;
    }
    setScanFile(file);
    setUploadedAttachmentId(null);
    setIsUploadingFile(true);
    setErrorMessage(null);
    try {
      const res = await uploadAchievementAttachment(file);
      setUploadedAttachmentId(res.id);
      notification.success('Đã tải lên bản scan đơn giấy.');
    } catch {
      setScanFile(null);
      setUploadedAttachmentId(null);
      const msg = 'Không thể tải tệp lên máy chủ. Vui lòng thử lại.';
      setErrorMessage(msg);
      notification.error(msg);
    } finally {
      setIsUploadingFile(false);
    }
  }, []);

  const handleRemoveFile = useCallback(() => {
    if (isUploadingFile) {
      return;
    }
    setScanFile(null);
    setUploadedAttachmentId(null);
  }, [isUploadingFile]);

  const handleSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (recordMutation.isPending || isUploadingFile) {
        return;
      }

      const nextErrors = validatePaperForm(values);
      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        setErrorMessage('Vui lòng kiểm tra và điền đầy đủ các trường bắt buộc được đánh dấu đỏ.');
        return;
      }

      setFieldErrors({});
      setErrorMessage(null);

      const normalizedCohort = values.cohortCode.trim().toUpperCase();
      const applicationForm: ApplicationFormFields = {
        academicAchievements: values.academicAchievements.trim() || undefined,
        academicResult: values.academicResult.trim(),
        className: values.className.trim(),
        cohortCode: normalizedCohort,
        commitmentAccepted: values.commitmentAccepted,
        conductResult: values.conductResult.trim(),
        dateOfBirth: values.dateOfBirth,
        facultyName: values.facultyName.trim(),
        fullName: values.fullName.trim(),
        languageCertificate: values.languageCertificate.trim() || undefined,
        majorName: values.majorName.trim(),
        phone: values.phone.trim(),
        placeOfBirth: values.placeOfBirth.trim(),
        specialization: values.specialization.trim() || undefined,
        studentCode: values.studentCode.trim().toLowerCase(),
      };

      recordMutation.mutate({
        applicationForm,
        note: values.note.trim() || undefined,
        paperFormAttachmentId: uploadedAttachmentId ?? undefined,
        studentCode: values.studentCode.trim(),
      });
    },
    [isUploadingFile, recordMutation, uploadedAttachmentId, values],
  );

  const isBusy = recordMutation.isPending || isUploadingFile;

  return {
    errorMessage,
    fieldErrors,
    handleFileChange,
    handleRemoveFile,
    handleSubmit,
    isBusy,
    isSubmitting: recordMutation.isPending,
    isUploadingFile,
    scanFile,
    setField,
    uploadedAttachmentId,
    values,
  };
}

export type PaperApplicationFormVM = ReturnType<typeof usePaperApplicationForm>;
