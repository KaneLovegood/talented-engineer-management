'use client';

import { Download, Eye, FileText } from 'lucide-react';

import { getFieldLabel } from '@/features/applications/components/reviewer-workspace/lib/field-labels';

interface CriterionEvidenceProps {
  achievementTypes: any[];
  matchedAch: any;
  onPreviewFile: (file: { fileId: string; originalName: string }) => void;
}

// Chi tiết minh chứng đã nộp + tệp đính kèm của 1 tiêu chí,
// tách từ applications-view.tsx (không đổi UI).
export function CriterionEvidence({
  achievementTypes,
  matchedAch,
  onPreviewFile,
}: CriterionEvidenceProps) {
  const snap = matchedAch?.snapshot || {};

  return (
    <>
      {/* List each individual field of the submitted achievement */}
      <div className="space-y-2">
        <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          Thông tin chi tiết minh chứng đã nộp
        </span>

        <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/50 p-3.5 text-xs sm:grid-cols-2">
          <div className="min-w-0">
            <span className="block text-[11px] font-medium text-slate-500">
              Tên minh chứng / Thành tích:
            </span>
            <span className="mt-0.5 block font-semibold break-words text-slate-800">
              {snap.title || '—'}
            </span>
          </div>

          {snap.issuer && (
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Đơn vị cấp / Tổ chức:
              </span>
              <span className="mt-0.5 block font-semibold text-slate-800">{snap.issuer}</span>
            </div>
          )}

          {snap.issuedDate && (
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Ngày cấp:</span>
              <span className="mt-0.5 block font-semibold text-slate-800">
                {snap.issuedDate.slice(0, 10)}
              </span>
            </div>
          )}

          {snap.level && (
            <div>
              <span className="block text-[11px] font-medium text-slate-500">Cấp độ / Hạng:</span>
              <span className="text-accent mt-0.5 block font-semibold">{snap.level}</span>
            </div>
          )}

          {snap.numericValue !== undefined && snap.numericValue !== null && (
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Giá trị số (Điểm / Số lượng):
              </span>
              <span className="text-accent mt-0.5 block font-mono text-sm font-bold">
                {snap.numericValue}
              </span>
            </div>
          )}

          {snap.textValue && (
            <div>
              <span className="block text-[11px] font-medium text-slate-500">
                Xếp loại / Giá trị chữ:
              </span>
              <span className="mt-0.5 block font-semibold text-slate-800">{snap.textValue}</span>
            </div>
          )}

          {/* Render all custom dynamic attributes field by field with human-friendly label */}
          {snap.attributes &&
            Object.entries(snap.attributes).map(([attrKey, attrVal]) => (
              <div key={attrKey} className="min-w-0">
                <span className="block text-[11px] font-medium text-slate-500">
                  {getFieldLabel(attrKey, achievementTypes)}:
                </span>
                <span className="mt-0.5 block font-semibold break-words text-slate-800">
                  {String(attrVal)}
                </span>
              </div>
            ))}
        </div>
      </div>

      {/* Attached Files with Preview & Download */}
      <div className="space-y-2">
        <span className="block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          Tệp tài liệu minh chứng đính kèm
        </span>

        {!snap.files || snap.files.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Không có tệp minh chứng đính kèm.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {snap.files.map((file: any) => {
              const fileUrl = `/api/achievements/files/${file.fileId}`;

              return (
                <div
                  key={file.fileId}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs transition-colors hover:bg-slate-100"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText className="text-accent size-4 shrink-0" />
                    <span className="truncate font-medium text-slate-800" title={file.originalName}>
                      {file.originalName}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewFile({
                          fileId: file.fileId,
                          originalName: file.originalName,
                        })
                      }
                      className="text-accent hover:border-accent-line hover:bg-accent-soft grid size-7 place-items-center rounded-lg border border-slate-200 bg-white transition-colors"
                      title="Xem trực tiếp tệp"
                    >
                      <Eye className="size-3.5" />
                    </button>

                    <a
                      href={fileUrl}
                      download={file.originalName}
                      className="grid size-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      title="Tải về"
                    >
                      <Download className="size-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
