'use client';

import {
  AlertTriangle,
  FileCheck2,
  FileText,
  MoreVertical,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import React, { useState } from 'react';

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
import { Skeleton, TableRowsSkeleton } from '@/components/ui/skeleton';
import {
  AchievementDetailModal,
  formatKstnYear,
} from '@/features/achievements/components/achievement-detail-modal';
import { AchievementFileChips } from '@/features/achievements/components/achievement-file-chips';
import { AchievementTableRow } from '@/features/achievements/components/achievement-table-row';
import type { PendingEvidenceUpload } from '@/features/achievements/hooks/use-save-achievement';
import type {
  AchievementEvidence,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { cleanAchievementTitle } from '@/features/achievements/utils/clean-achievement-title';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notifyApiError } from '@/lib/notification';

interface ListProps {
  achievements: StudentAchievement[];
  busyId: string | null;
  isFetching?: boolean;
  isLoading?: boolean;
  onDelete: (id: string) => Promise<void>;
  onEdit: (achievement: StudentAchievement) => void;
  onReplace: (id: string, files: File[], removed: AchievementEvidence[]) => Promise<void>;
  onResetFilters?: () => void;
  onUpload: (id: string, file: File) => Promise<void>;
  totalCount?: number;
  uploads: Record<string, PendingEvidenceUpload>;
}

export function AchievementsList(props: ListProps) {
  const { isSystemAdmin, canUpdate, canDelete } = useRbac();
  const canUpdateAchievement = isSystemAdmin || canUpdate('ACHIEVEMENT');
  const canDeleteAchievement = isSystemAdmin || canDelete('ACHIEVEMENT');

  const [selectedForDetail, setSelectedForDetail] = useState<StudentAchievement | null>(null);
  const [deletingAchievement, setDeletingAchievement] = useState<StudentAchievement | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    originalName: string;
    sizeBytes: number;
    url: string;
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
        sizeBytes: evidence.sizeBytes,
        url,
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

  if (props.isLoading) {
    return (
      <div className="flex flex-col space-y-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="h-0.5 w-full overflow-hidden bg-blue-100">
            <div className="h-full w-full animate-pulse bg-blue-600" />
          </div>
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
                    Năm KSTN
                  </th>
                  <th scope="col" className="px-4 py-3 whitespace-nowrap">
                    Ngày nộp
                  </th>
                  <th scope="col" className="w-[260px] min-w-[250px] px-4 py-3 whitespace-nowrap">
                    Tệp minh chứng
                  </th>
                  <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <TableRowsSkeleton columns={6} rows={5} />
              </tbody>
            </table>
          </div>
          <div className="divide-y divide-slate-100 md:hidden">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="size-6 rounded-lg" />
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="h-8 w-full rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (props.achievements.length === 0) {
    if (props.totalCount !== undefined && props.totalCount > 0) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-12">
          <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
            <FileCheck2 aria-hidden="true" className="text-accent size-8" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">
            Không tìm thấy thành tích phù hợp
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-slate-500 sm:text-sm">
            Không có thành tích nào khớp với bộ lọc và từ khóa tìm kiếm hiện tại của bạn.
          </p>
          {props.onResetFilters && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={props.onResetFilters}
                className="gap-1.5 rounded-lg border-slate-300 text-xs font-semibold text-slate-700"
              >
                <RotateCcw className="size-3.5" />
                <span>Đặt lại bộ lọc</span>
              </Button>
            </div>
          )}
        </div>
      );
    }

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
        {props.isFetching && (
          <div className="h-0.5 w-full overflow-hidden bg-blue-100">
            <div className="h-full w-full animate-pulse bg-blue-600" />
          </div>
        )}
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
                  Năm KSTN
                </th>
                <th scope="col" className="px-4 py-3 whitespace-nowrap">
                  Ngày nộp
                </th>
                <th scope="col" className="w-[260px] min-w-[250px] px-4 py-3 whitespace-nowrap">
                  Tệp minh chứng
                </th>
                <th scope="col" className="px-4 py-3 text-right whitespace-nowrap">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {props.achievements.map((achievement, index) => (
                <AchievementTableRow
                  key={achievement.id}
                  achievement={achievement}
                  index={index}
                  isBusy={props.busyId === achievement.id}
                  canUpdate={Boolean(canUpdateAchievement)}
                  canDelete={Boolean(canDeleteAchievement)}
                  loadingPreviewId={loadingPreviewId}
                  onSelect={() => setSelectedForDetail(achievement)}
                  onEdit={() => props.onEdit(achievement)}
                  onDelete={() => setDeletingAchievement(achievement)}
                  onPreview={handlePreview}
                  onDownload={handleDownload}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card List View (No horizontal scroll) */}
        <div className="divide-y divide-slate-100 md:hidden">
          {props.achievements.map((achievement, index) => {
            const submissionDate = achievement.submittedAt || achievement.createdAt;
            const formattedSubmissionDate = submissionDate
              ? new Intl.DateTimeFormat('vi-VN').format(new Date(submissionDate))
              : '—';

            const isBusy = props.busyId === achievement.id;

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
                        {cleanAchievementTitle(
                          achievement.title && achievement.title !== 'Thành tích'
                            ? achievement.title
                            : achievement.achievementType?.name || achievement.title,
                          achievement.numericValue,
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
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

                {/* Body: 2 cột Năm KSTN & Ngày nộp */}
                <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                  <div>
                    <span className="block text-[11px] text-slate-500">Năm KSTN:</span>
                    <span className="font-semibold text-slate-800">
                      {formatKstnYear(achievement.achievementYear)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Ngày nộp:</span>
                    <span className="font-semibold text-slate-800">{formattedSubmissionDate}</span>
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
        />
      )}

      {/* File Lightbox Preview Modal with Zoom & Pan */}
      <FilePreviewModal file={previewFile} onClose={closePreview} />
    </div>
  );
}
