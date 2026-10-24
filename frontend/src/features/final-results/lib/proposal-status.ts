export function getProposalStatusBadge(status?: string) {
  switch (status) {
    case 'SUBMITTED_TO_ACADEMIC_AFFAIRS':
      return {
        label: 'Chờ P. Đào tạo thẩm định',
        className: 'border-indigo-200 bg-indigo-50 text-indigo-800',
      };
    case 'SUBMITTED_TO_RECTOR':
      return {
        label: 'Chờ BGH phê duyệt',
        className: 'border-amber-200 bg-amber-50 text-amber-800',
      };
    case 'WAITING_ACADEMIC_AFFAIRS_RETURN':
      return {
        label: 'Chờ PĐT trả kết quả',
        className: 'border-purple-200 bg-purple-50 text-purple-800',
      };
    case 'APPROVED_BY_RECTOR':
      return {
        label: 'BGH đã phê duyệt',
        className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'REJECTED':
      return {
        label: 'Yêu cầu điều chỉnh',
        className: 'border-rose-200 bg-rose-50 text-rose-800',
      };
    default:
      return {
        label: 'Dự thảo',
        className: 'border-slate-200 bg-slate-50 text-slate-600',
      };
  }
}
