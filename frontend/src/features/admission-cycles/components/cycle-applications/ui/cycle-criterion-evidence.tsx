'use client';

import { FileText, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import type { CriterionSubmissionItem } from '@/features/achievements/api/achievements.api';
import { apiClient } from '@/features/auth/api/auth.api';
import { notification } from '@/lib/notification';

export function CycleCriterionEvidence({
  submission,
}: {
  submission: CriterionSubmissionItem | null;
}) {
  const [preview, setPreview] = useState<PreviewFile | null>(null);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const previewUrl = useRef<string | null>(null);
  const fileRequest = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      fileRequest.current?.abort();
      if (previewUrl.current) {
        URL.revokeObjectURL(previewUrl.current);
      }
    },
    [],
  );

  const openFile = async (file: CriterionSubmissionItem['files'][number]) => {
    const fileId = file.fileId || file.id;
    if (!fileId) {
      return;
    }
    fileRequest.current?.abort();
    const request = new AbortController();
    fileRequest.current = request;
    setLoadingFileId(fileId);
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${fileId}/download`, {
        responseType: 'blob',
        signal: request.signal,
      });
      if (request.signal.aborted) {
        return;
      }
      if (previewUrl.current) {
        URL.revokeObjectURL(previewUrl.current);
      }
      previewUrl.current = URL.createObjectURL(response.data);
      setPreview({
        fileId,
        mimeType: response.data.type || undefined,
        originalName:
          file.originalName || file.originalFileName || file.fileName || file.name || 'Minh chứng',
        sizeBytes: response.data.size || undefined,
        url: previewUrl.current,
      });
    } catch {
      if (!request.signal.aborted) {
        notification.error('Không thể tải minh chứng. Vui lòng thử lại.');
      }
    } finally {
      if (!request.signal.aborted) {
        setLoadingFileId(null);
      }
    }
  };

  return (
    <div className="max-w-full min-w-0 space-y-1 text-left">
      {(submission?.files ?? []).map((file, index) => {
        const fileId = file.fileId || file.id;
        const name =
          file.originalName ||
          file.originalFileName ||
          file.fileName ||
          file.name ||
          `Minh chứng ${index + 1}`;
        return (
          <button
            key={fileId || index}
            type="button"
            disabled={!fileId || loadingFileId !== null}
            onClick={() => void openFile(file)}
            title={name}
            className="text-accent focus-visible:ring-ring flex max-w-full min-w-0 cursor-pointer items-center gap-2 overflow-hidden rounded-lg p-1 text-left text-xs hover:underline focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loadingFileId === fileId ? (
              <LoaderCircle className="size-4 shrink-0 animate-spin" />
            ) : (
              <FileText className="size-4 shrink-0" />
            )}
            <span className="min-w-0 truncate">{name}</span>
          </button>
        );
      })}
      {!submission && (
        <span className="text-fg-muted block truncate text-xs" title="Chưa tải được minh chứng">
          Chưa tải được minh chứng
        </span>
      )}
      {submission && !submission.files.length && (
        <span className="text-fg-muted block truncate text-xs" title="Không có tệp minh chứng">
          Không có tệp minh chứng
        </span>
      )}
      <FilePreviewModal
        file={preview}
        onClose={() => {
          setPreview(null);
          if (previewUrl.current) {
            URL.revokeObjectURL(previewUrl.current);
            previewUrl.current = null;
          }
        }}
      />
    </div>
  );
}
