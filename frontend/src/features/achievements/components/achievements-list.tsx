'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  LockKeyhole,
  Pencil,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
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
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification, notifyApiError } from '@/lib/notification';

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
      <div className="rounded-xl border border-dashed border-[#c4c6d2] bg-white px-6 py-12 text-center">
        <FileCheck2 aria-hidden="true" className="mx-auto size-10 text-[#395ca5]" />
        <h2 className="mt-4 font-semibold">Chưa có thành tích nào</h2>
        <p className="mt-1 text-sm text-[#434651]">
          Chọn khai báo thủ công hoặc AI hỗ trợ để nộp thành tích đầu tiên.
        </p>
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

  const inputRef = useRef<HTMLInputElement>(null);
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
    !achievement.locked &&
    (achievement.status === 'DRAFT' ||
      achievement.status === 'NEEDS_SUPPLEMENT' ||
      achievement.status === 'PENDING');
  const deletable =
    canDeleteAchievement &&
    !achievement.locked &&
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

  async function chooseFile(file?: File) {
    if (!file) {
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notification.error('Tệp minh chứng không được vượt quá 10 MB.', {
        id: 'achievement-file-too-large',
      });
      return;
    }
    try {
      await onUpload(achievement.id, file);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    } catch (error) {
      notifyApiError(error, {
        fallback: 'Không thể tải minh chứng lên. Vui lòng thử lại.',
        id: 'upload-achievement-evidence-error',
      });
    }
  }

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
            <span className="rounded-full bg-[#eceef1] px-2.5 py-1 text-[12px] font-medium text-[#434651]">
              {achievement.sourceFlow === 'AI_ASSISTED' ? 'AI hỗ trợ' : 'Thủ công'}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-semibold">{achievement.title}</h2>
          <p className="mt-1 text-sm text-[#434651]">
            {achievement.issuer} ·{' '}
            {new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))}
          </p>
          {achievement.reviewerComment && (
            <p className="mt-3 rounded-lg bg-[#fff3e0] p-3 text-[13px] text-[#8a4b00]">
              <strong>Phản hồi:</strong> {achievement.reviewerComment}
            </p>
          )}
          {achievement.locked && (
            <p className="mt-3 flex items-center gap-2 rounded-lg bg-[#fff3e0] p-3 text-[13px] text-[#735a00]">
              <LockKeyhole aria-hidden="true" className="size-4" />
              Thành tích đang được dùng trong hồ sơ nên không thể sửa hoặc xóa.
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
            <>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => onEdit(achievement)}
                className="h-9"
              >
                <Pencil aria-hidden="true" /> Sửa
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className="h-9"
              >
                <Upload aria-hidden="true" /> Tải minh chứng
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                className="sr-only"
                onChange={(event) => void chooseFile(event.target.files?.[0])}
              />
            </>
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
        {editable && (
          <div
            {...dropzone.getRootProps()}
            className="mt-3 cursor-pointer rounded-lg border border-dashed border-[#8c9199] p-4 text-center text-sm text-[#434651]"
          >
            <input {...dropzone.getInputProps()} />
            {markedForRemoval.length
              ? `${markedForRemoval.length} tệp cũ đang chờ thay thế. Chọn tệp mới; tệp cũ chỉ bị xóa khi tất cả tải lên thành công.`
              : 'Kéo thả PDF, PNG hoặc JPEG vào đây, hoặc bấm để chọn (tối đa 5 tệp).'}
          </div>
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
        <div className="mt-5 flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => setConfirmingDelete(true)}
            className="self-start text-[#93000a] hover:bg-[#ffdad6]"
          >
            <Trash2 aria-hidden="true" /> Xóa
          </Button>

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
        </div>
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

function AchievementDetails({ achievement }: { achievement: StudentAchievement }) {
  const attributes = Object.entries(achievement.attributes);
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <DetailValue label="Loại" value={achievement.achievementType.name} />
      <DetailValue
        label="Nguồn dữ liệu"
        value={achievement.sourceFlow === 'AI_ASSISTED' ? 'AI hỗ trợ' : 'Thủ công'}
      />
      <DetailValue label="Đơn vị cấp" value={achievement.issuer} />
      <DetailValue
        label="Ngày cấp"
        value={new Intl.DateTimeFormat('vi-VN').format(new Date(achievement.issuedDate))}
      />
      <DetailValue label="Cấp độ" value={achievement.level ?? '—'} />
      <DetailValue
        label="Giá trị"
        value={achievement.numericValue?.toString() ?? achievement.textValue ?? '—'}
      />
      {attributes.map(([key, value]) => (
        <DetailValue key={key} label={key} value={String(value)} />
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
