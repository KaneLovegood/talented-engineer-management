'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useDropzone } from 'react-dropzone';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  downloadAchievementEvidence,
  getAchievement,
} from '@/features/achievements/api/achievements.api';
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
const statusClasses: Record<AchievementStatus, string> = {
  DRAFT: 'bg-[#eceef1] text-[#434651]',
  PENDING: 'bg-[#fff3e0] text-[#8a4b00]',
  APPROVED: 'bg-[#d7f5e5] text-[#0b6b3e]',
  REJECTED: 'bg-[#ffdad6] text-[#93000a]',
  NEEDS_SUPPLEMENT: 'bg-[#d9e2ff] text-[#1c448c]',
};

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
  if (props.achievements.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-12">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 text-[#002b6b] ring-8 ring-blue-50/50">
          <FileCheck2 aria-hidden="true" className="size-8 text-[#002b6b]" />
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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#002b6b] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]"
          >
            <FileText className="size-3.5" /> Khai báo thành tích của bạn
          </a>
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      {props.achievements.map((achievement) => (
        <AchievementCard
          key={achievement.id}
          achievement={achievement}
          busy={props.busyId === achievement.id}
          onDelete={props.onDelete}
          onEdit={props.onEdit}
          onUpload={props.onUpload}
          onReplace={props.onReplace}
          uploads={props.uploads}
        />
      ))}
    </div>
  );
}

function AchievementCard({
  achievement,
  busy,
  onDelete,
  onEdit,
  onReplace,
  onUpload,
  uploads,
}: Omit<ListProps, 'achievements' | 'busyId'> & {
  achievement: StudentAchievement;
  busy: boolean;
}) {
  const { isSystemAdmin, canUpdate, canDelete } = useRbac();
  const canUpdateAchievement = isSystemAdmin || canUpdate('ACHIEVEMENT');
  const canDeleteAchievement = isSystemAdmin || canDelete('ACHIEVEMENT');

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [markedForRemoval, setMarkedForRemoval] = useState<AchievementEvidence[]>([]);
  const [showDetails, setShowDetails] = useState(false);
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

  const detailQuery = useQuery({
    enabled: showDetails,
    queryKey: ['achievements', 'detail', achievement.id],
    queryFn: () => getAchievement(achievement.id),
  });
  const editable =
    canUpdateAchievement &&
    (achievement.status === 'DRAFT' ||
      achievement.status === 'NEEDS_SUPPLEMENT' ||
      achievement.status === 'PENDING');
  const deletable =
    canDeleteAchievement &&
    (achievement.status === 'DRAFT' ||
      achievement.status === 'NEEDS_SUPPLEMENT' ||
      achievement.status === 'PENDING');
  const dropzone = useDropzone({
    accept: { 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
    disabled: !editable || achievement.evidence.length - markedForRemoval.length >= 5,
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

  return (
    <article
      className={`rounded-xl border bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] ${achievement.evidence.length === 0 ? 'border-[#ba1a1a]' : 'border-[#c4c6d2]'}`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5]">
              {achievement.achievementType.name.toUpperCase()}
            </span>
            <span
              className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${statusClasses[achievement.status]}`}
            >
              {statusLabels[achievement.status]}
            </span>
            {achievement.sourceFlow === 'AI_ASSISTED' && (
              <span className="rounded-full bg-[#eceef1] px-2.5 py-1 text-[12px] font-medium text-[#434651]">
                AI hỗ trợ
              </span>
            )}
          </div>
          <h2 className="mt-2 text-lg font-semibold">
            {achievement.title && achievement.title !== 'Thành tích'
              ? achievement.title
              : achievement.achievementType?.name || achievement.title}
          </h2>
          <p className="mt-1 text-sm text-[#434651]">
            {[
              isValidIssuer(achievement.issuer) ? achievement.issuer?.trim() : null,
              achievement.issuedDate
                ? new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {achievement.reviewerComment && (
            <p className="mt-3 rounded-lg bg-[#fff3e0] p-3 text-[13px] text-[#8a4b00]">
              <strong>Phản hồi:</strong> {achievement.reviewerComment}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowDetails((current) => !current)}
            className="h-9"
          >
            {showDetails ? <X aria-hidden="true" /> : <Eye aria-hidden="true" />}
            {showDetails ? 'Đóng chi tiết' : 'Xem chi tiết'}
          </Button>
          {editable && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onEdit(achievement)}
              className="h-9"
            >
              <Pencil aria-hidden="true" /> Sửa
            </Button>
          )}
          {deletable && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmingDelete(true)}
              className="h-9 border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 aria-hidden="true" /> Xóa
            </Button>
          )}
        </div>
      </div>
      {showDetails && (
        <div className="mt-4 rounded-xl border border-[#c4c6d2] bg-[#f7f9fc] p-4">
          {detailQuery.isPending ? (
            <div aria-label="Đang tải chi tiết thành tích" className="space-y-2">
              <div className="h-4 w-1/3 animate-pulse rounded bg-[#e0e3e6]" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#e0e3e6]" />
              <div className="h-20 animate-pulse rounded bg-[#eceef1]" />
            </div>
          ) : detailQuery.isError || !detailQuery.data ? (
            <p role="alert" className="text-sm text-[#93000a]">
              Không thể tải chi tiết thành tích.
            </p>
          ) : (
            <AchievementDetails achievement={detailQuery.data} />
          )}
        </div>
      )}
      <div className="mt-4 border-t border-[#e0e3e6] pt-4">
        <p className="text-[12px] font-semibold text-[#434651]">
          MINH CHỨNG ({achievement.evidence.length})
        </p>
        {achievement.evidence.length ? (
          <ul className="mt-2 grid gap-2">
            {achievement.evidence.map((evidence) => (
              <li
                key={evidence.id}
                className="flex min-w-0 items-center gap-3 rounded-lg bg-[#f2f4f7] px-3 py-2 text-sm"
              >
                <FileText aria-hidden="true" className="size-4 shrink-0 text-[#395ca5]" />
                <button
                  type="button"
                  onClick={() => void handlePreview(evidence)}
                  className="min-w-0 flex-1 truncate text-left font-medium text-[#191c1e] transition hover:text-[#002b6b] hover:underline"
                  title={`Xem ${evidence.originalName}`}
                >
                  {evidence.originalName}
                </button>
                <span className="shrink-0 text-xs text-[#747782]">
                  {(evidence.sizeBytes / 1024 / 1024).toFixed(2)} MB
                </span>

                <button
                  type="button"
                  aria-label={`Xem trước ${evidence.originalName}`}
                  title={`Xem trước ${evidence.originalName}`}
                  disabled={loadingPreviewId === evidence.fileId}
                  onClick={() => void handlePreview(evidence)}
                  className="rounded p-1 text-[#395ca5] transition hover:bg-[#e0e3e6] hover:text-[#002b6b] disabled:opacity-50"
                >
                  {loadingPreviewId === evidence.fileId ? (
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <Eye aria-hidden="true" className="size-4" />
                  )}
                </button>

                <button
                  type="button"
                  aria-label={`Tải xuống ${evidence.originalName}`}
                  title={`Tải xuống ${evidence.originalName}`}
                  onClick={() => {
                    void downloadAchievementEvidence(evidence.fileId, evidence.originalName).catch(
                      (error) =>
                        notifyApiError(error, {
                          fallback: 'Không thể tải minh chứng xuống. Vui lòng thử lại.',
                          id: 'download-achievement-evidence-error',
                        }),
                    );
                  }}
                  className="rounded p-1 text-[#395ca5] transition hover:bg-[#e0e3e6] hover:text-[#002b6b]"
                >
                  <Download aria-hidden="true" className="size-4" />
                </button>
                {editable && (
                  <button
                    type="button"
                    aria-label={`Đánh dấu xóa ${evidence.originalName}`}
                    title={`Đánh dấu xóa ${evidence.originalName}`}
                    onClick={() =>
                      setMarkedForRemoval((current) =>
                        current.some((item) => item.fileId === evidence.fileId)
                          ? current.filter((item) => item.fileId !== evidence.fileId)
                          : [...current, evidence],
                      )
                    }
                    className={`rounded p-1 transition hover:bg-[#ffdad6] ${
                      markedForRemoval.some((item) => item.fileId === evidence.fileId)
                        ? 'text-[#ba1a1a]'
                        : 'text-[#747782] hover:text-[#ba1a1a]'
                    }`}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] font-medium text-[#ba1a1a]">
            Thiếu minh chứng. Hỗ trợ PDF, PNG, JPEG; tối đa 10 MB mỗi tệp.
          </p>
        )}
        {Object.values(uploads)
          .filter((upload) => upload.achievementId === achievement.id)
          .map((upload) => (
            <div key={upload.file.name} className="mt-2 text-xs">
              <div className="flex justify-between">
                <span>{upload.file.name}</span>
                <span className={upload.error ? 'text-[#ba1a1a]' : ''}>
                  {upload.error ?? `${upload.progress}%`}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-[#e0e3e6]">
                <div
                  className="h-full bg-[#395ca5] transition-all"
                  style={{ width: `${upload.progress}%` }}
                />
              </div>
            </div>
          ))}
      </div>
      {deletable && (
        <ConfirmationModal
          isOpen={confirmingDelete}
          onClose={() => setConfirmingDelete(false)}
          variant="danger"
          title="Xác nhận xóa thành tích"
          description={`Xóa vĩnh viễn "${achievement.title || achievement.achievementType?.name || 'thành tích này'}"? Thao tác này không thể hoàn tác.`}
          confirmText="Xóa thành tích"
          isLoading={busy}
          onConfirm={async () => {
            await onDelete(achievement.id);
            setConfirmingDelete(false);
          }}
        />
      )}

      {previewFile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={closePreview}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#e0e3e6] bg-[#f8f9fa] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5 pr-4">
                <FileText className="size-5 shrink-0 text-[#002b6b]" />
                <span
                  className="truncate text-sm font-semibold text-[#191c1e]"
                  title={previewFile.originalName}
                >
                  {previewFile.originalName}
                </span>
                <span className="shrink-0 text-xs text-[#747782]">
                  ({(previewFile.sizeBytes / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded p-1.5 text-[#434651] transition hover:bg-[#e0e3e6]"
                  title="Mở trong tab mới"
                >
                  <ExternalLink className="size-4" />
                </a>
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="rounded p-1.5 text-[#434651] transition hover:bg-[#e0e3e6]"
                  title="Tải xuống tệp"
                >
                  <Download className="size-4" />
                </a>
                <button
                  type="button"
                  onClick={closePreview}
                  className="rounded p-1.5 text-[#434651] transition hover:bg-[#ffdad6] hover:text-[#ba1a1a]"
                  title="Đóng"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {/* Preview Body */}
            <div className="flex max-h-[75vh] min-h-[350px] flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
              {/\.(png|jpe?g|webp|svg|gif)$/i.test(previewFile.originalName) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain shadow-sm"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[70vh] w-full rounded-lg border border-slate-200 bg-white shadow-sm"
                />
              ) : (
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-3 size-16 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a428a]"
                  >
                    <Download className="size-4" /> Tải về máy để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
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

function AchievementDetails({ achievement }: { achievement: StudentAchievement }) {
  const hasLevel = Boolean(
    achievement.level &&
    achievement.level.trim() !== '' &&
    achievement.level !== '—' &&
    achievement.level.toLowerCase() !== 'chưa cập nhật',
  );
  const hasIssuer = isValidIssuer(achievement.issuer);
  const hasValue = Boolean(
    (achievement.numericValue !== null && achievement.numericValue !== undefined) ||
    (achievement.textValue &&
      achievement.textValue.trim() !== '' &&
      achievement.textValue !== '—' &&
      achievement.textValue.toLowerCase() !== 'chưa cập nhật'),
  );

  const attributes = Object.entries(achievement.attributes || {}).filter(([key, val]) => {
    if (
      val === null ||
      val === undefined ||
      String(val).trim() === '' ||
      String(val).trim() === '—'
    ) {
      return false;
    }
    const upperKey = key.trim().toUpperCase();
    const strVal = String(val).trim().toLowerCase();

    // Không hiện nếu giá trị là "Chưa cập nhật", null, undefined, —
    if (
      strVal === 'chưa cập nhật' ||
      strVal === 'chua cap nhat' ||
      strVal === 'null' ||
      strVal === 'undefined' ||
      strVal === '—' ||
      strVal === '-'
    ) {
      return false;
    }

    // Loại bỏ các trường trùng lặp thông tin đã hiển thị ở cấp trên
    if (
      hasLevel &&
      (upperKey === 'AWARD_LEVEL' || upperKey === 'COMPETITION_SCOPE') &&
      strVal === achievement.level?.trim().toLowerCase()
    ) {
      return false;
    }
    if (
      hasIssuer &&
      (upperKey === 'ORGANIZER' || upperKey === 'ORGANIZATION' || upperKey === 'ISSUER') &&
      strVal === achievement.issuer?.trim().toLowerCase()
    ) {
      return false;
    }
    if (
      (upperKey === 'TEN_CUOC_THI' || upperKey === 'COMPETITION_NAME' || upperKey === 'TITLE') &&
      strVal === achievement.title?.trim().toLowerCase()
    ) {
      return false;
    }
    if (
      hasValue &&
      (upperKey === 'AWARD_RANK' || upperKey === 'RANK') &&
      strVal === achievement.textValue?.trim().toLowerCase()
    ) {
      return false;
    }
    if (
      hasValue &&
      (upperKey === 'GPA' ||
        upperKey === 'SCORE_AVG_4' ||
        upperKey === 'DIEM_REN_LUYEN' ||
        upperKey === 'CONDUCT_SCORE') &&
      Number(val) === achievement.numericValue
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      {achievement.achievementType?.name && (
        <DetailValue label="Loại" value={achievement.achievementType.name} />
      )}
      {achievement.sourceFlow === 'AI_ASSISTED' && (
        <DetailValue label="Nguồn dữ liệu" value="AI hỗ trợ" />
      )}
      {hasIssuer && <DetailValue label="Đơn vị cấp" value={achievement.issuer} />}
      {achievement.issuedDate && (
        <DetailValue
          label="Ngày cấp"
          value={new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))}
        />
      )}
      {hasLevel && <DetailValue label="Cấp độ" value={achievement.level!} />}
      {hasValue && (
        <DetailValue
          label="Giá trị"
          value={achievement.numericValue?.toString() ?? achievement.textValue!}
        />
      )}
      {attributes.map(([key, value]) => (
        <DetailValue
          key={key}
          label={getFieldLabel(key, achievement.achievementType)}
          value={String(value)}
        />
      ))}
    </div>
  );
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-[#747782] uppercase">{label}</p>
      <p className="mt-1 break-words text-[#191c1e]">{value}</p>
    </div>
  );
}
