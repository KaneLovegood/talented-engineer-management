export type PreviewEvidenceReviewStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_SUPPLEMENT' | null | undefined;

export function previewEvidenceStatusCopy(status: PreviewEvidenceReviewStatus): string {
  switch (status) {
    case 'REJECTED':
      return 'Điểm dự kiến — minh chứng hiện không hợp lệ.';
    case 'NEEDS_SUPPLEMENT':
      return 'Điểm dự kiến — cần bổ sung minh chứng để được công nhận.';
    case 'APPROVED':
      return 'Điểm dự kiến — minh chứng đã được xác minh.';
    case 'PENDING':
    default:
      return 'Điểm dự kiến — đang chờ xác minh minh chứng.';
  }
}
