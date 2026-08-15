'use client';

import { Download, FileCheck2, FileText, LockKeyhole, Pencil, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';

import { Button } from '@/components/ui/button';
import { downloadAchievementEvidence } from '@/features/achievements/api/achievements.api';
import type { PendingEvidenceUpload } from '@/features/achievements/hooks/use-save-achievement';
import type {
  AchievementEvidence,
  AchievementStatus,
  StudentAchievement,
} from '@/features/achievements/types/achievement.types';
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
          Chọn “Khai báo thành tích” để tạo bản nháp đầu tiên.
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      {props.achievements.map((achievement) => (
        <AchievementCard
          key={achievement.id}
          {...props}
          achievement={achievement}
          busy={props.busyId === achievement.id}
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
  onUpload,
  onReplace,
  uploads,
}: Omit<ListProps, 'achievements' | 'busyId'> & {
  achievement: StudentAchievement;
  busy: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [markedForRemoval, setMarkedForRemoval] = useState<AchievementEvidence[]>([]);
  const editable =
    !achievement.locked &&
    (achievement.status === 'DRAFT' || achievement.status === 'NEEDS_SUPPLEMENT');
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
        {editable && (
          <div className="flex shrink-0 flex-wrap gap-2">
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
          </div>
        )}
      </div>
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
                <span className="min-w-0 flex-1 truncate">{evidence.originalName}</span>
                <span className="shrink-0 text-xs text-[#747782]">
                  {(evidence.sizeBytes / 1024 / 1024).toFixed(2)} MB
                </span>

                <button
                  type="button"
                  aria-label={`Tải xuống ${evidence.originalName}`}
                  onClick={() => {
                    void downloadAchievementEvidence(evidence.fileId, evidence.originalName).catch(
                      (error) =>
                        notifyApiError(error, {
                          fallback: 'Không thể tải minh chứng xuống. Vui lòng thử lại.',
                          id: 'download-achievement-evidence-error',
                        }),
                    );
                  }}
                  className="text-[#395ca5]"
                >
                  <Download aria-hidden="true" className="size-4" />
                </button>
                {editable && (
                  <button
                    type="button"
                    aria-label={`Đánh dấu xóa ${evidence.originalName}`}
                    onClick={() =>
                      setMarkedForRemoval((current) =>
                        current.some((item) => item.fileId === evidence.fileId)
                          ? current.filter((item) => item.fileId !== evidence.fileId)
                          : [...current, evidence],
                      )
                    }
                    className={
                      markedForRemoval.some((item) => item.fileId === evidence.fileId)
                        ? 'text-[#ba1a1a]'
                        : 'text-[#747782]'
                    }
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
      {editable && (
        <div className="mt-5 flex flex-col gap-3 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:items-center sm:justify-between">
          {confirmingDelete ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-2 text-[13px] text-[#93000a]"
            >
              <span>Xóa vĩnh viễn bản nháp này?</span>
              <Button
                type="button"
                variant="destructive"
                disabled={busy}
                onClick={() => void onDelete(achievement.id)}
              >
                Xác nhận xóa
              </Button>
              <Button type="button" variant="ghost" onClick={() => setConfirmingDelete(false)}>
                Hủy
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirmingDelete(true)}
              className="self-start text-[#93000a] hover:bg-[#ffdad6]"
            >
              <Trash2 aria-hidden="true" /> Xóa bản nháp
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
