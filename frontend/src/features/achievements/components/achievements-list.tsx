'use client';

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  MoreVertical,
  Paperclip,
  Pencil,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FilePreviewModal } from '@/components/ui/file-preview-modal';
import type { PendingEvidenceUpload } from '@/features/achievements/hooks/use-save-achievement';
import type {
  AchievementEvidence,
  AchievementStatus,
  AchievementType,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notifyApiError } from '@/lib/notification';

const statusLabels: Record<AchievementStatus, string> = {
  DRAFT: 'Bản nháp',
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Bị từ chối',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
};

const statusClasses: Record<AchievementStatus, { badge: string; icon: React.ReactNode }> = {
  DRAFT: {
    badge: 'border-slate-200 bg-slate-100 text-slate-700',
    icon: <Clock className="size-3 text-slate-500" />,
  },
  PENDING: {
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: <Clock className="size-3 text-amber-600" />,
  },
  APPROVED: {
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: <CheckCircle2 className="size-3 text-emerald-600" />,
  },
  REJECTED: {
    badge: 'border-rose-200 bg-rose-50 text-rose-800',
    icon: <XCircle className="size-3 text-rose-600" />,
  },
  NEEDS_SUPPLEMENT: {
    badge: 'border-blue-200 bg-blue-50 text-blue-800',
    icon: <AlertCircle className="size-3 text-blue-600" />,
  },
};

function AchievementFileChips({
  evidence,
  onPreview,
  onDownload,
  loadingPreviewId,
  onViewAll,
}: {
  evidence: AchievementEvidence[];
  onPreview: (ev: AchievementEvidence) => void;
  onDownload: (ev: AchievementEvidence) => void;
  loadingPreviewId: string | null;
  onViewAll: () => void;
}) {
  if (!evidence || evidence.length === 0) {
    return <span className="text-xs text-slate-400 italic">Chưa có tệp</span>;
  }

  if (evidence.length === 1) {
    const file = evidence[0];
    const isLoading = loadingPreviewId === file.fileId;
    return (
      <div className="group inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50">
        <FileText className="text-accent size-3.5 shrink-0" />
        <span
          className="max-w-[170px] truncate text-[11.5px] font-medium text-slate-800"
          title={file.originalName}
        >
          {file.originalName}
        </span>
        <div className="flex items-center gap-0.5 border-l border-slate-200 pl-1.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={(e) => {
              e.stopPropagation();
              void onPreview(file);
            }}
            className="hover:bg-accent-soft hover:text-accent grid size-6 place-items-center rounded text-slate-500 transition-colors"
            title="Xem trước"
          >
            {isLoading ? (
              <LoaderCircle className="text-accent size-3 animate-spin" />
            ) : (
              <Eye className="size-3" />
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void onDownload(file);
            }}
            className="grid size-6 place-items-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            title="Tải xuống"
          >
            <Download className="size-3" />
          </button>
        </div>
      </div>
    );
  }

  // 2+ files
  const firstFile = evidence[0];
  const isLoading = loadingPreviewId === firstFile.fileId;
  return (
    <div className="group inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50">
      <Paperclip className="text-accent size-3.5 shrink-0" />
      <span
        className="text-accent cursor-pointer text-[11.5px] font-semibold hover:underline"
        onClick={(e) => {
          e.stopPropagation();
          onViewAll();
        }}
        title="Bấm để xem danh sách tất cả các tệp"
      >
        {evidence.length} tệp minh chứng
      </span>
      <div className="flex items-center gap-0.5 border-l border-slate-200 pl-1.5">
        <button
          type="button"
          disabled={isLoading}
          onClick={(e) => {
            e.stopPropagation();
            void onPreview(firstFile);
          }}
          className="hover:bg-accent-soft hover:text-accent grid size-6 place-items-center rounded text-slate-500 transition-colors"
          title="Xem nhanh tệp đầu tiên"
        >
          {isLoading ? (
            <LoaderCircle className="text-accent size-3 animate-spin" />
          ) : (
            <Eye className="size-3" />
          )}
        </button>
      </div>
    </div>
  );
}

interface ListProps {
  achievements: StudentAchievement[];
  busyId: string | null;
  uploads: Record<string, PendingEvidenceUpload>;
  onDelete: (id: string) => Promise<void>;
  onEdit: (achievement: StudentAchievement) => void;
  onUpload: (id: string, file: File) => Promise<void>;
  onReplace: (id: string, files: File[], removed: AchievementEvidence[]) => Promise<void>;
}

export function AchievementsList(props: ListProps) {
  const { isSystemAdmin, canUpdate, canDelete } = useRbac();
  const canUpdateAchievement = isSystemAdmin || canUpdate('ACHIEVEMENT');
  const canDeleteAchievement = isSystemAdmin || canDelete('ACHIEVEMENT');

  const [selectedForDetail, setSelectedForDetail] = useState<StudentAchievement | null>(null);
  const [deletingAchievement, setDeletingAchievement] = useState<StudentAchievement | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    originalName: string;
    url: string;
    sizeBytes: number;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  const handlePreview = async (evidence: AchievementEvidence) => {
    try {
      setLoadingPreviewId(evidence.fileId);
      const response = await apiClient.get<Blob>(
        `/achievement-evidence/${evidence.fileId}/download`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        originalName: evidence.originalName,
        url,
        sizeBytes: evidence.sizeBytes,
      });
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải bản xem trước minh chứng. Vui lòng thử lại.',
        id: 'preview-achievement-evidence-error',
      });
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  const handleDownload = async (evidence: AchievementEvidence) => {
    try {
      const response = await apiClient.get<Blob>(
        `/achievement-evidence/${evidence.fileId}/download`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = evidence.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải tệp minh chứng xuống.',
        id: 'download-achievement-evidence-error',
      });
    }
  };

  if (props.achievements.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-12">
        <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
          <FileCheck2 aria-hidden="true" className="text-accent size-8" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-slate-900">
          Chưa có thành tích hoặc minh chứng nào
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500 sm:text-sm">
          Bạn chưa khai báo thành tích nào vào hồ sơ cá nhân. Hãy thêm các thành tích, giải thưởng
          học thuật hoặc nghiên cứu khoa học để sẵn sàng nộp hồ sơ xét tuyển KSTN.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/dashboard/achievements/declare"
            className="bg-accent hover:bg-accent-strong inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold text-white shadow-xs"
          >
            <FileText className="size-3.5" /> Khai báo thành tích của bạn
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-4">
      {/* Tabular Container */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Desktop Table View */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-bg text-fg-muted border-b border-slate-200 text-[11px] font-bold tracking-[0.05em] whitespace-nowrap uppercase">
                <th scope="col" className="w-12 px-3.5 py-3 text-center whitespace-nowrap">
                  #
                </th>
                <th scope="col" className="min-w-[240px] px-4 py-3 whitespace-nowrap">
                  Thành tích
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Năm đạt được
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Ngày nộp
                </th>
                <th scope="col" className="min-w-[180px] px-4 py-3 whitespace-nowrap">
                  Tệp minh chứng
                </th>
                <th scope="col" className="px-4 py-3 text-center whitespace-nowrap">
                  Trạng thái
                </th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {props.achievements.map((achievement, index) => {
                const year =
                  achievement.achievementYear ??
                  (achievement.issuedDate ? new Date(achievement.issuedDate).getFullYear() : null);
                const submissionDate = achievement.submittedAt || achievement.createdAt;
                const formattedSubmissionDate = submissionDate
                  ? new Intl.DateTimeFormat('vi-VN').format(new Date(submissionDate))
                  : '—';
                const formattedIssuedDate = achievement.issuedDate
                  ? new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))
                  : null;

                const statusInfo = statusClasses[achievement.status] || statusClasses.PENDING;
                const isBusy = props.busyId === achievement.id;

                const isTitleSameAsType =
                  achievement.achievementType?.name &&
                  achievement.title.trim().toLowerCase() ===
                    achievement.achievementType.name.trim().toLowerCase();

                return (
                  <tr
                    key={achievement.id}
                    onClick={() => setSelectedForDetail(achievement)}
                    className="group hover:bg-accent-soft/60 cursor-pointer transition-colors odd:bg-white even:bg-slate-50/35"
                  >
                    {/* # Column */}
                    <td className="px-3.5 py-4 text-center align-middle font-mono text-xs text-slate-400">
                      {index + 1}
                    </td>

                    {/* Tên minh chứng + Tag Loại minh chứng gộp */}
                    <td className="px-4 py-3.5 align-middle">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {achievement.title && achievement.title !== 'Thành tích'
                              ? achievement.title
                              : achievement.achievementType?.name || achievement.title}
                          </span>
                          {achievement.sourceFlow === 'AI_ASSISTED' && (
                            <span className="inline-flex shrink-0 items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                              AI hỗ trợ
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {/* Tag Loại minh chứng - chỉ hiện khi không trùng chữ với tên thành tích */}
                          {achievement.achievementType?.name && !isTitleSameAsType && (
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100/70 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {achievement.achievementType.name}
                            </span>
                          )}

                          {isValidIssuer(achievement.issuer) && (
                            <span className="text-xs text-slate-500">
                              Cấp bởi: {achievement.issuer.trim()}
                            </span>
                          )}
                        </div>

                        {achievement.reviewerComment && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-amber-800">
                            <AlertTriangle className="size-3 shrink-0 text-amber-600" />
                            <span className="truncate" title={achievement.reviewerComment}>
                              Phản hồi: {achievement.reviewerComment}
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Năm đạt được (Chỉ còn 1 dòng) */}
                    <td className="px-4 py-3.5 align-middle text-xs font-semibold whitespace-nowrap text-slate-800">
                      {year ? `${year}` : '—'}
                    </td>

                    {/* Ngày nộp (Gộp ngày cấp vào đây nếu khác ngày nộp) */}
                    <td className="px-4 py-3.5 align-middle text-xs whitespace-nowrap">
                      <span className="font-medium text-slate-700">{formattedSubmissionDate}</span>
                      {formattedIssuedDate && formattedIssuedDate !== formattedSubmissionDate && (
                        <span className="block text-[11px] text-slate-400">
                          Cấp ngày: {formattedIssuedDate}
                        </span>
                      )}
                    </td>

                    {/* Tệp minh chứng: Dùng FileChip */}
                    <td className="px-4 py-3.5 align-middle">
                      <AchievementFileChips
                        evidence={achievement.evidence}
                        onPreview={handlePreview}
                        onDownload={handleDownload}
                        loadingPreviewId={loadingPreviewId}
                        onViewAll={() => setSelectedForDetail(achievement)}
                      />
                    </td>

                    {/* Trạng thái duyệt: StatusBadge */}
                    <td className="px-4 py-3.5 text-center align-middle whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold whitespace-nowrap ${statusInfo.badge}`}
                      >
                        {statusInfo.icon}
                        <span className="whitespace-nowrap">
                          {statusLabels[achievement.status] || achievement.status}
                        </span>
                      </span>
                    </td>

                    {/* Thao tác: Overflow Menu ⋮ */}
                    <td className="px-3 py-3.5 text-right align-middle">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          type="button"
                          onClick={(e) => e.stopPropagation()}
                          className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 data-[state=open]:bg-slate-100 data-[state=open]:text-slate-900"
                          title="Thao tác"
                        >
                          <MoreVertical className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="bottom" align="end" className="w-44">
                          {canUpdateAchievement && (
                            <DropdownMenuItem
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                props.onEdit(achievement);
                              }}
                            >
                              <Pencil className="mr-2 size-3.5 text-blue-600" />
                              <span>Chỉnh sửa</span>
                            </DropdownMenuItem>
                          )}
                          {canDeleteAchievement && (
                            <>
                              {canUpdateAchievement && <DropdownMenuSeparator />}
                              <DropdownMenuItem
                                destructive
                                disabled={isBusy}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingAchievement(achievement);
                                }}
                              >
                                <Trash2 className="mr-2 size-3.5 text-rose-600" />
                                <span>Xóa thành tích</span>
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Card List View (No horizontal scroll) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {props.achievements.map((achievement, index) => {
            const year =
              achievement.achievementYear ??
              (achievement.issuedDate ? new Date(achievement.issuedDate).getFullYear() : null);
            const submissionDate = achievement.submittedAt || achievement.createdAt;
            const formattedSubmissionDate = submissionDate
              ? new Intl.DateTimeFormat('vi-VN').format(new Date(submissionDate))
              : '—';
            const formattedIssuedDate = achievement.issuedDate
              ? new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))
              : null;

            const statusInfo = statusClasses[achievement.status] || statusClasses.PENDING;
            const isBusy = props.busyId === achievement.id;

            const isTitleSameAsType =
              achievement.achievementType?.name &&
              achievement.title.trim().toLowerCase() ===
                achievement.achievementType.name.trim().toLowerCase();

            return (
              <div
                key={achievement.id}
                onClick={() => setSelectedForDetail(achievement)}
                className="cursor-pointer space-y-3 p-4 transition-colors hover:bg-slate-50/80"
              >
                {/* Header: STT + Tên + Tag + Trạng thái + Menu ⋮ */}
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                        {index + 1}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {achievement.title && achievement.title !== 'Thành tích'
                          ? achievement.title
                          : achievement.achievementType?.name || achievement.title}
                      </span>
                      {achievement.sourceFlow === 'AI_ASSISTED' && (
                        <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                          AI
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {achievement.achievementType?.name && !isTitleSameAsType && (
                        <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          {achievement.achievementType.name}
                        </span>
                      )}
                      {isValidIssuer(achievement.issuer) && (
                        <span className="text-[11px] text-slate-500">
                          Cấp bởi: {achievement.issuer.trim()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${statusInfo.badge}`}
                    >
                      {statusInfo.icon}
                      <span className="whitespace-nowrap">
                        {statusLabels[achievement.status] || achievement.status}
                      </span>
                    </span>

                    <DropdownMenu>
                      <DropdownMenuTrigger
                        type="button"
                        onClick={(e) => e.stopPropagation()}
                        className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="Thao tác"
                      >
                        <MoreVertical className="size-3.5" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent side="bottom" align="end" className="w-44">
                        {canUpdateAchievement && (
                          <DropdownMenuItem
                            disabled={isBusy}
                            onClick={(e) => {
                              e.stopPropagation();
                              props.onEdit(achievement);
                            }}
                          >
                            <Pencil className="mr-2 size-3.5 text-blue-600" />
                            <span>Chỉnh sửa</span>
                          </DropdownMenuItem>
                        )}
                        {canDeleteAchievement && (
                          <>
                            {canUpdateAchievement && <DropdownMenuSeparator />}
                            <DropdownMenuItem
                              destructive
                              disabled={isBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingAchievement(achievement);
                              }}
                            >
                              <Trash2 className="mr-2 size-3.5 text-rose-600" />
                              <span>Xóa thành tích</span>
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Body: 2 cột Năm đạt được & Ngày nộp */}
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                  <div>
                    <span className="block text-[11px] text-slate-500">Năm đạt được:</span>
                    <span className="font-semibold text-slate-800">
                      {year ? `Năm ${year}` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Ngày nộp:</span>
                    <span className="font-semibold text-slate-800">{formattedSubmissionDate}</span>
                    {formattedIssuedDate && formattedIssuedDate !== formattedSubmissionDate && (
                      <span className="block text-[10px] text-slate-400">
                        Cấp: {formattedIssuedDate}
                      </span>
                    )}
                  </div>
                </div>

                {/* Tệp minh chứng */}
                <div className="space-y-1">
                  <span className="block text-[11px] font-semibold text-slate-500">
                    Tệp minh chứng:
                  </span>
                  <AchievementFileChips
                    evidence={achievement.evidence}
                    onPreview={handlePreview}
                    onDownload={handleDownload}
                    loadingPreviewId={loadingPreviewId}
                    onViewAll={() => setSelectedForDetail(achievement)}
                  />
                </div>

                {/* Reviewer comment */}
                {achievement.reviewerComment && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
                    <AlertTriangle className="size-3.5 shrink-0 text-amber-600" />
                    <p className="truncate">
                      <strong className="font-semibold">Phản hồi:</strong>{' '}
                      {achievement.reviewerComment}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Confirmation Modal for Delete */}
      {deletingAchievement && (
        <ConfirmationModal
          isOpen={Boolean(deletingAchievement)}
          variant="destructive"
          title="Xác nhận xóa thành tích"
          description={
            <span>
              Bạn có chắc chắn muốn xóa thành tích{' '}
              <strong>&ldquo;{deletingAchievement.title}&rdquo;</strong> khỏi kho thành tích cá
              nhân?
            </span>
          }
          note="Lưu ý: Nếu thành tích này đã từng được đính kèm vào một Hồ sơ xét tuyển đã nộp, bản lưu hồ sơ xét tuyển đó vẫn sẽ được giữ nguyên độc lập không bị ảnh hưởng."
          confirmText="Xác nhận xóa"
          cancelText="Hủy bỏ"
          isLoading={props.busyId === deletingAchievement.id}
          onClose={() => setDeletingAchievement(null)}
          onConfirm={async () => {
            const id = deletingAchievement.id;
            setDeletingAchievement(null);
            await props.onDelete(id);
          }}
        />
      )}

      {/* Detail & Evidence Management Modal */}
      {selectedForDetail && (
        <AchievementDetailModal
          achievement={selectedForDetail}
          canEdit={Boolean(canUpdateAchievement)}
          onClose={() => setSelectedForDetail(null)}
          onEdit={() => {
            const ach = selectedForDetail;
            setSelectedForDetail(null);
            props.onEdit(ach);
          }}
          onPreview={handlePreview}
          onDownload={handleDownload}
          loadingPreviewId={loadingPreviewId}
          onUpload={props.onUpload}
          onReplace={props.onReplace}
        />
      )}

      {/* File Lightbox Preview Modal with Zoom & Pan */}
      <FilePreviewModal file={previewFile} onClose={closePreview} />
    </div>
  );
}

interface DetailModalProps {
  achievement: StudentAchievement;
  canEdit: boolean;
  onClose: () => void;
  onEdit: () => void;
  onPreview: (evidence: AchievementEvidence) => void;
  onDownload: (evidence: AchievementEvidence) => void;
  loadingPreviewId: string | null;
  onUpload: (id: string, file: File) => Promise<void>;
  onReplace: (id: string, files: File[], removed: AchievementEvidence[]) => Promise<void>;
}

function AchievementDetailModal({
  achievement,
  canEdit,
  loadingPreviewId,
  onClose,
  onDownload,
  onEdit,
  onPreview,
  onReplace,
  onUpload,
}: DetailModalProps) {
  const [markedForRemoval, setMarkedForRemoval] = useState<AchievementEvidence[]>([]);
  const statusInfo = statusClasses[achievement.status] || statusClasses.PENDING;

  const dropzone = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
    disabled: !canEdit || achievement.evidence.length - markedForRemoval.length >= 5,
    maxSize: 10 * 1024 * 1024,
    multiple: true,
    onDrop: async (files) => {
      const accepted = files.slice(
        0,
        Math.max(0, 5 - achievement.evidence.length + markedForRemoval.length),
      );
      if (accepted.length === 0) {
        return;
      }
      try {
        if (markedForRemoval.length) {
          await onReplace(achievement.id, accepted, markedForRemoval);
          setMarkedForRemoval([]);
        } else {
          await Promise.all(accepted.map((file) => onUpload(achievement.id, file)));
        }
      } catch (error) {
        notifyApiError(error, {
          fallback: 'Không thể cập nhật minh chứng. Vui lòng thử lại.',
          id: 'replace-achievement-evidence-error',
        });
      }
    },
  });

  const year =
    achievement.achievementYear ??
    (achievement.issuedDate ? new Date(achievement.issuedDate).getFullYear() : null);
  const formattedSubmissionDate =
    achievement.submittedAt || achievement.createdAt
      ? new Intl.DateTimeFormat('vi-VN').format(
          new Date(achievement.submittedAt || achievement.createdAt),
        )
      : '—';
  const formattedIssuedDate = achievement.issuedDate
    ? new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-accent text-[11px] font-bold tracking-wider uppercase">
                {achievement.achievementType?.name}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusInfo.badge}`}
              >
                {statusInfo.icon}
                <span>{statusLabels[achievement.status]}</span>
              </span>
              {achievement.sourceFlow === 'AI_ASSISTED' && (
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                  AI hỗ trợ
                </span>
              )}
            </div>
            <h3 className="mt-1.5 font-[family-name:var(--font-hanken)] text-lg font-bold text-slate-900">
              {achievement.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Reviewer Comment Banner */}
          {achievement.reviewerComment && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <strong className="block font-semibold text-amber-800">
                Ý kiến từ Ban xét duyệt:
              </strong>
              <p className="mt-1">{achievement.reviewerComment}</p>
            </div>
          )}

          {/* Approved status notice */}
          {achievement.status === 'APPROVED' && (
            <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-blue-600" />
              <span>
                Thành tích này đã được phê duyệt. Nếu bạn thực hiện chỉnh sửa hoặc thay đổi tệp minh
                chứng, trạng thái sẽ chuyển về <strong>Chờ duyệt</strong> để được xem xét lại.
              </span>
            </div>
          )}

          {/* Metadata Grid */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
            <h4 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
              Thông tin minh chứng
            </h4>
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <MetaField label="Loại thành tích" value={achievement.achievementType?.name} />
              <MetaField label="Năm đạt được" value={year ? `Năm ${year}` : '—'} />
              <MetaField label="Ngày nộp hồ sơ" value={formattedSubmissionDate} />
              <MetaField label="Ngày cấp chứng chỉ" value={formattedIssuedDate || '—'} />
              {isValidIssuer(achievement.issuer) && (
                <MetaField label="Đơn vị / Cơ quan cấp" value={achievement.issuer} />
              )}
              {achievement.level && (
                <MetaField label="Cấp độ / Xếp loại" value={achievement.level} />
              )}
              {achievement.numericValue !== null && achievement.numericValue !== undefined && (
                <MetaField label="Điểm / Giá trị số" value={String(achievement.numericValue)} />
              )}
              {achievement.textValue && (
                <MetaField label="Xếp hạng / Danh hiệu" value={achievement.textValue} />
              )}
            </div>
          </div>

          {/* Detailed Attributes */}
          {achievement.attributes && Object.keys(achievement.attributes).length > 0 && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
              <h4 className="mb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
                Các thuộc tính chi tiết
              </h4>
              <AchievementAttributesList achievement={achievement} />
            </div>
          )}

          {/* Evidence Files List */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-700 uppercase">
                <Paperclip className="text-accent size-3.5" />
                Tệp minh chứng đính kèm ({achievement.evidence.length})
              </h4>
              <span className="text-[11px] text-slate-400">Tối đa 5 tệp</span>
            </div>

            {achievement.evidence.length === 0 ? (
              <p className="py-2 text-xs text-slate-400 italic">
                Chưa có tệp minh chứng nào được đính kèm.
              </p>
            ) : (
              <ul className="space-y-2">
                {achievement.evidence.map((evidence) => {
                  const isMarked = markedForRemoval.some((item) => item.fileId === evidence.fileId);
                  return (
                    <li
                      key={evidence.fileId}
                      className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs transition-colors ${
                        isMarked
                          ? 'border-rose-200 bg-rose-50 text-rose-800'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="text-accent size-4 shrink-0" />
                        <span className="truncate font-medium text-slate-800">
                          {evidence.originalName}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          ({(evidence.sizeBytes / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={loadingPreviewId === evidence.fileId}
                          onClick={() => onPreview(evidence)}
                          className="h-7 px-2 text-xs"
                          title="Xem trước"
                        >
                          {loadingPreviewId === evidence.fileId ? (
                            <LoaderCircle className="text-accent size-3 animate-spin" />
                          ) : (
                            <Eye className="size-3 text-slate-600" />
                          )}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onDownload(evidence)}
                          className="h-7 px-2 text-xs"
                          title="Tải về"
                        >
                          <Download className="size-3 text-slate-600" />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Drag & Drop to add files directly */}
            {canEdit && achievement.evidence.length < 5 && (
              <div
                {...dropzone.getRootProps()}
                className="hover:border-accent mt-3 cursor-pointer rounded-xl border-2 border-dashed border-slate-200 p-4 text-center transition-colors hover:bg-slate-50"
              >
                <input {...dropzone.getInputProps()} />
                <Upload className="mx-auto size-5 text-slate-400" />
                <p className="mt-1 text-xs font-medium text-slate-600">
                  Kéo thả hoặc bấm để tải thêm tệp minh chứng (PDF, JPG, PNG tối đa 10MB)
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>

          {canEdit && (
            <Button
              type="button"
              size="sm"
              onClick={onEdit}
              className="bg-accent hover:bg-accent-strong gap-1.5 text-white"
            >
              <Pencil className="size-3.5" />
              <span>Chỉnh sửa thông tin</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function MetaField({ label, value }: { label: string; value?: string | null }) {
  if (!value) {
    return null;
  }
  return (
    <div>
      <span className="block text-[10px] font-semibold text-slate-400 uppercase">{label}</span>
      <span className="mt-0.5 block font-medium break-words text-slate-800">{value}</span>
    </div>
  );
}

function AchievementAttributesList({ achievement }: { achievement: StudentAchievement }) {
  const attributes = Object.entries(achievement.attributes || {}).filter(([key, val]) => {
    if (
      val === null ||
      val === undefined ||
      String(val).trim() === '' ||
      String(val).trim() === '—'
    ) {
      return false;
    }
    const strVal = String(val).trim().toLowerCase();
    return (
      strVal !== 'chưa cập nhật' &&
      strVal !== 'chua cap nhat' &&
      strVal !== 'null' &&
      strVal !== 'undefined'
    );
  });

  if (attributes.length === 0) {
    return <p className="text-xs text-slate-400 italic">Không có thuộc tính phụ.</p>;
  }

  return (
    <div className="grid gap-2.5 text-xs sm:grid-cols-2">
      {attributes.map(([key, value]) => (
        <MetaField
          key={key}
          label={getFieldLabel(key, achievement.achievementType)}
          value={Array.isArray(value) ? value.join(', ') : String(value)}
        />
      ))}
    </div>
  );
}

function isValidIssuer(issuer?: string | null): boolean {
  if (!issuer) {
    return false;
  }
  const trimmed = issuer.trim();
  if (!trimmed) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  return (
    lower !== 'chưa cập nhật' &&
    lower !== 'chua cap nhat' &&
    lower !== '—' &&
    lower !== '-' &&
    lower !== 'null' &&
    lower !== 'undefined'
  );
}

const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_TYPE: 'Loại chứng chỉ',
  COMPETITION_NAME: 'Tên cuộc thi',
  COMPETITION_SCOPE: 'Cấp tổ chức',
  CONDUCT_SCORE: 'Điểm rèn luyện',
  COURSE_NAME: 'Tên khóa học liên quan đến ngành học',
  CREDITS: 'Số tín chỉ',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  DIEM_REN_LUYEN: 'Điểm rèn luyện',
  DOI: 'DOI / Đường dẫn công bố',
  DURATION: 'Thời gian',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  FORMAT: 'Hình thức',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  ORGANIZER: 'Đơn vị tổ chức',
  ORGANIZATION: 'Đơn vị tổ chức',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  PROJECT_NAME: 'Tên dự án',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  ROLE: 'Vai trò tham gia',
  SCORE_AVG_4: 'Điểm GPA hệ 4',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  TEN_CUOC_THI: 'Tên cuộc thi',
  TEN_KHOA_HOC_LIEN_QUAN_DEN_NGANH_HOC: 'Tên khóa học liên quan đến ngành học',
  THOI_GIAN: 'Thời gian',
  HINH_THUC: 'Hình thức',
  DON_VI_THOI_GIAN: 'Đơn vị thời gian',
  TIME_UNIT: 'Đơn vị thời gian',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
};

function getFieldLabel(key: string, type?: AchievementType): string {
  const upper = key.trim().toUpperCase();
  if (type) {
    const field = type.attributesSchema?.find((f) => f.key.toUpperCase() === upper);
    if (field?.label) {
      return field.label;
    }
    if (type.schemas) {
      for (const s of type.schemas) {
        const sf = s.fields?.find((f) => f.key.toUpperCase() === upper);
        if (sf?.label) {
          return sf.label;
        }
      }
    }
  }
  if (standardFieldLabels[upper]) {
    return standardFieldLabels[upper];
  }
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
