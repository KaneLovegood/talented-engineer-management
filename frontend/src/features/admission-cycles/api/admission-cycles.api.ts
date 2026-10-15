import axios from 'axios';

import type {
  AdmissionCycle,
  AdmissionCycleStatus,
  ConfirmPaperApplicationInput,
  CreateAdmissionCycleInput,
  CycleApplicationSummary,
  CycleCreationOption,
  CycleCreationOptionsParams,
  CycleEndSummary,
  CycleProposalDetail,
  CycleRosterEntry,
  DecideCycleProposalInput,
  ForwardCycleProposalInput,
  ListAdmissionCyclesParams,
  PaginatedAdmissionCyclesResponse,
  RecordPaperApplicationInput,
  SubmitCycleProposalInput,
  UpdateAdmissionCycleInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { formatCycleDeleteBlockedMessage } from '@/lib/api-error';

export async function getCycleCreationOptions(
  params: CycleCreationOptionsParams = {},
): Promise<CycleCreationOption[]> {
  return (
    await apiClient.get<CycleCreationOption[]>('/program-cycles/creation-options', {
      params: {
        academicYear: params.academicYear,
        programId: params.programId,
        type: params.type,
      },
    })
  ).data;
}

/**
 * Students a promotion/completion cycle would review. The list is a preview:
 * the backend freezes it into applications when the cycle is first opened.
 */
export async function getCycleRosterPreview(programId: string): Promise<CycleRosterEntry[]> {
  return (
    await apiClient.get<CycleRosterEntry[]>('/program-cycles/roster-preview', {
      params: { programId },
    })
  ).data;
}

export async function getCycleEndSummary(cycleId: string): Promise<CycleEndSummary> {
  return (await apiClient.get<CycleEndSummary>(`/program-cycles/${cycleId}/end-summary`)).data;
}

export async function getCyclePublicationSummary(cycleId: string): Promise<CycleEndSummary> {
  return getCycleEndSummary(cycleId);
}

export async function listAdmissionCycles(
  params: ListAdmissionCyclesParams = {},
): Promise<AdmissionCycle[]> {
  return (
    await apiClient.get<AdmissionCycle[]>('/program-cycles', {
      params: {
        cohort: params.cohort,
        programId: params.programId,
        status: params.status,
        type: params.type,
      },
    })
  ).data;
}

export async function listPaginatedAdmissionCycles(
  params: ListAdmissionCyclesParams = {},
): Promise<PaginatedAdmissionCyclesResponse> {
  return (
    await apiClient.get<PaginatedAdmissionCyclesResponse>('/program-cycles', {
      params: {
        cohort: params.cohort,
        limit: params.limit ?? 20,
        page: params.page ?? 1,
        programId: params.programId,
        q: params.q,
        status: params.status,
        type: params.type,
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

export async function updateAdmissionCycleIntakePaused(
  id: string,
  intakePaused: boolean,
): Promise<AdmissionCycle> {
  return (
    await apiClient.patch<AdmissionCycle>(`/program-cycles/${id}/intake-paused`, { intakePaused })
  ).data;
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

export async function getCycleProposal(cycleId: string): Promise<CycleProposalDetail> {
  return (await apiClient.get<CycleProposalDetail>(`/program-cycles/${cycleId}/proposal`)).data;
}

export async function submitCycleProposal(
  cycleId: string,
  input: SubmitCycleProposalInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(`/program-cycles/${cycleId}/proposal/submit`, input)
  ).data;
}

export async function forwardCycleProposal(
  cycleId: string,
  input: ForwardCycleProposalInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(
      `/program-cycles/${cycleId}/proposal/forward-to-rector`,
      input,
    )
  ).data;
}

export async function decideCycleProposal(
  cycleId: string,
  input: DecideCycleProposalInput,
): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(
      `/program-cycles/${cycleId}/proposal/rector-decision`,
      input,
    )
  ).data;
}

export async function publishCycleProposal(cycleId: string): Promise<CycleProposalDetail> {
  return (
    await apiClient.post<CycleProposalDetail>(`/program-cycles/${cycleId}/proposal/publish`, {})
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
        pendingCount?: number;
        progressionCount?: number;
        requiredSeats?: number;
        status?: string;
      }
    | undefined;

  if (body?.code === 'CYCLE_REVIEW_NOT_ACTIVE') {
    return 'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét duyệt đang ở trạng thái xét duyệt.';
  }
  if (body?.code === 'APPLICATION_NOT_SUBMITTED') {
    return 'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.';
  }
  if (body?.code === 'CYCLE_CRITERIA_KIND_MISMATCH') {
    return 'Bộ tiêu chí không đúng loại đợt xét duyệt. Vui lòng chọn hoặc phân loại lại bộ tiêu chí.';
  }
  if (body?.code === 'CYCLE_CRITERIA_LOCKED') {
    return 'Không thể đổi bộ tiêu chí vì đợt đã hoạt động. Bạn có thể dừng đợt và tạo lại với bộ tiêu chí mới.';
  }
  if (body?.code === 'CYCLE_CRITERIA_OUT_OF_SCOPE') {
    return 'Bộ tiêu chí không thuộc khóa tuyển sinh hoặc phạm vi áp dụng của chương trình này.';
  }
  if (body?.code === 'CYCLE_CRITERIA_NOT_PUBLISHED') {
    return 'Phiên bản bộ tiêu chí phải ở trạng thái đã công bố và còn khả dụng.';
  }
  if (body?.code === 'CYCLE_CRITERIA_EMPTY') {
    return 'Phiên bản bộ tiêu chí chưa có tiêu chí nào.';
  }
  if (body?.code === 'CYCLE_ROSTER_EMPTY') {
    return 'Chương trình chưa có sinh viên đang học để lập danh sách xét duyệt bắt buộc.';
  }
  if (body?.code === 'PROGRAM_ROSTER_CYCLE_ALREADY_ACTIVE') {
    return 'Chương trình đã có một đợt xét lên lớp hoặc hoàn thành đang hoạt động. Hãy kết thúc đợt đó trước.';
  }
  if (body?.code === 'CYCLE_PENDING_APPLICATIONS') {
    return `Còn ${body.pendingCount ?? 0} hồ sơ chưa có kết luận cuối cùng hoặc đang chờ bổ sung. Vui lòng xử lý trước khi kết thúc đợt.`;
  }
  if (body?.code === 'CYCLE_ENROLLMENT_CONFLICT') {
    return 'Một số sinh viên trong danh sách không còn ở trạng thái đang học. Vui lòng tải lại dữ liệu.';
  }
  if (body?.code === 'CYCLE_STATUS_CONFLICT') {
    return 'Trạng thái của đợt đã thay đổi. Vui lòng tải lại dữ liệu.';
  }
  if (body?.code === 'CYCLE_NOT_OPEN') {
    return 'Đợt xét duyệt không ở trạng thái đang diễn ra hoặc đã hết hạn.';
  }
  if (body?.code === 'CYCLE_DEADLINE_PASSED') {
    return 'Đợt xét duyệt đã hết hạn nhận hồ sơ.';
  }
  if (body?.code === 'CYCLE_NOT_ACCEPTING_APPLICATIONS') {
    return 'Đợt xét tuyển đang tạm dừng nhận hồ sơ mới hoặc đã kết thúc.';
  }
  if (body?.code === 'STUDENT_ALREADY_ENROLLED') {
    return 'Sinh viên đã được ghi nhận nhập học trong chương trình.';
  }
  if (body?.code === 'ADMISSION_ENROLLMENT_NOT_CREATED') {
    return 'Không thể xếp lớp hoặc tạo bản ghi nhập học cho sinh viên.';
  }
  if (body?.code === 'MANDATORY_CRITERION_NOT_APPROVED') {
    return 'Còn tiêu chí bắt buộc chưa được thẩm định đạt.';
  }
  if (body?.code === 'CYCLE_NOT_IN_ROSTER') {
    return 'Sinh viên không thuộc danh sách xét duyệt của đợt này.';
  }
  if (body?.code === 'APPLICATION_DECISION_REASON_REQUIRED') {
    return 'Vui lòng nhập lý do cho quyết định không đạt hoặc yêu cầu bổ sung.';
  }
  if (body?.code === 'CYCLE_CRITERIA_NOT_LINKED') {
    return 'Phiên bản bộ tiêu chí chưa được liên kết với chương trình học.';
  }
  if (body?.code === 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE') {
    return formatCycleDeleteBlockedMessage(
      body,
      typeof body.message === 'string' ? body.message : undefined,
    );
  }
  if (body?.code === 'PAPER_SUBMISSION_NOT_ALLOWED') {
    return 'Đợt xét duyệt này không cho phép nộp hồ sơ giấy.';
  }
  if (body?.code === 'PROGRAM_CLASS_NOT_CONFIGURED') {
    return 'Chương trình chưa được cấu hình lớp hoặc sĩ số tối đa mỗi lớp.';
  }
  if (body?.code === 'PROGRAM_CLASS_CAPACITY_EXCEEDED') {
    return `Tổng chỗ còn lại trong các lớp (${body.availableSeats ?? 0}) không đủ cho ${body.requiredSeats ?? 0} sinh viên trúng tuyển.`;
  }
  if (body?.code === 'CYCLE_RESULTS_LOCKED') {
    return 'Đợt xét duyệt đã kết thúc, không thể chỉnh sửa kết quả duyệt.';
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
