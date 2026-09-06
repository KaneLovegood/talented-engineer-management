import axios from 'axios';

import type {
  AdmissionCycle,
  AdmissionCycleStatus,
  ConfirmPaperApplicationInput,
  CreateAdmissionCycleInput,
  CycleApplicationSummary,
  CycleCreationOption,
  ListAdmissionCyclesParams,
  RecordPaperApplicationInput,
  UpdateAdmissionCycleInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { ApplicationFormTemplateConfig } from '@/features/admission-cycles/types/application-form-template.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { formatCycleDeleteBlockedMessage } from '@/lib/api-error';

export async function getCycleCreationOptions(
  academicYear?: string,
): Promise<CycleCreationOption[]> {
  return (
    await apiClient.get<CycleCreationOption[]>('/program-cycles/creation-options', {
      params: academicYear ? { academicYear } : undefined,
    })
  ).data;
}

export async function listAdmissionCycles(
  params: ListAdmissionCyclesParams = {},
): Promise<AdmissionCycle[]> {
  return (
    await apiClient.get<AdmissionCycle[]>('/program-cycles', {
      params: {
        programId: params.programId,
        status: params.status,
      },
    })
  ).data;
}

export async function getAdmissionCycle(id: string): Promise<AdmissionCycle> {
  return (await apiClient.get<AdmissionCycle>(`/program-cycles/${id}`)).data;
}

export async function createAdmissionCycle(
  input: CreateAdmissionCycleInput,
): Promise<AdmissionCycle> {
  return (await apiClient.post<AdmissionCycle>('/program-cycles', input)).data;
}

export async function updateAdmissionCycle(
  id: string,
  input: UpdateAdmissionCycleInput,
): Promise<AdmissionCycle> {
  return (await apiClient.patch<AdmissionCycle>(`/program-cycles/${id}`, input)).data;
}

export async function updateAdmissionCycleStatus(
  id: string,
  status: AdmissionCycleStatus,
): Promise<AdmissionCycle> {
  return (await apiClient.patch<AdmissionCycle>(`/program-cycles/${id}/status`, { status })).data;
}

export async function updateCycleFormTemplate(
  cycleId: string,
  template: ApplicationFormTemplateConfig,
): Promise<AdmissionCycle> {
  return (await apiClient.put<AdmissionCycle>(`/program-cycles/${cycleId}/form-template`, template))
    .data;
}

export async function deleteAdmissionCycle(id: string, adminReason?: string): Promise<null> {
  const trimmedReason = adminReason?.trim();
  return (
    await apiClient.delete<null>(`/program-cycles/${id}`, {
      data: trimmedReason ? { adminReason: trimmedReason } : undefined,
    })
  ).data;
}

export async function listCycleApplications(id: string): Promise<CycleApplicationSummary[]> {
  return (await apiClient.get<CycleApplicationSummary[]>(`/program-cycles/${id}/applications`))
    .data;
}

export async function recordPaperApplication(
  cycleId: string,
  input: RecordPaperApplicationInput,
): Promise<unknown> {
  return (await apiClient.post<unknown>(`/program-cycles/${cycleId}/paper-applications`, input))
    .data;
}

export async function confirmPaperApplication(
  cycleId: string,
  applicationId: string,
  input: ConfirmPaperApplicationInput,
): Promise<unknown> {
  return (
    await apiClient.post<unknown>(
      `/program-cycles/${cycleId}/applications/${applicationId}/confirm-paper`,
      input,
    )
  ).data;
}

export function admissionCycleErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return 'Đã xảy ra lỗi. Vui lòng thử lại.';
  }
  const body = error.response?.data as
    | {
        availableSeats?: number;
        blockingCycleStatuses?: string[];
        code?: string;
        enrollmentCount?: number;
        issues?: Array<{ message: string }>;
        largestClassSize?: number;
        message?: string | string[];
        progressionCount?: number;
        requiredSeats?: number;
        status?: string;
      }
    | undefined;

  if (body?.code === 'CYCLE_REVIEW_NOT_ACTIVE') {
    return 'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét tuyển đang ở trạng thái xét duyệt.';
  }
  if (body?.code === 'APPLICATION_NOT_SUBMITTED') {
    return 'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.';
  }
  if (body?.code === 'CYCLE_CRITERIA_NOT_LINKED') {
    return 'Phiên bản bộ tiêu chí chưa được liên kết với chương trình học.';
  }
  if (body?.code === 'CYCLE_DELETE_BLOCKED') {
    return formatCycleDeleteBlockedMessage(
      body,
      typeof body.message === 'string' ? body.message : undefined,
    );
  }
  if (body?.code === 'PAPER_SUBMISSION_NOT_ALLOWED') {
    return 'Đợt xét tuyển này không cho phép nộp hồ sơ giấy.';
  }
  if (body?.code === 'PROGRAM_CLASS_NOT_CONFIGURED') {
    return 'Chương trình chưa được cấu hình lớp hoặc sĩ số tối đa mỗi lớp.';
  }
  if (body?.code === 'PROGRAM_CLASS_CAPACITY_EXCEEDED') {
    return `Tổng chỗ còn lại trong các lớp (${body.availableSeats ?? 0}) không đủ cho ${body.requiredSeats ?? 0} sinh viên trúng tuyển.`;
  }
  if (body?.code === 'CYCLE_RESULTS_LOCKED') {
    return 'Đợt xét tuyển đã chốt kết quả hoặc công bố, không thể chỉnh sửa kết quả duyệt.';
  }
  if (body?.code === 'PROGRAM_CLASS_CAPACITY_BELOW_ENROLLMENT') {
    return `Sĩ số tối đa không thể nhỏ hơn số sinh viên hiện có trong lớp (${body.largestClassSize ?? 0} sinh viên).`;
  }
  if (body?.issues?.length) {
    return body.issues.map((issue) => issue.message).join(' ');
  }
  if (Array.isArray(body?.message)) {
    return body.message.join(' ');
  }
  return body?.message ?? 'Không thể kết nối đến máy chủ.';
}
