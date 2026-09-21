import { ChevronDown, ScanText, TriangleAlert } from 'lucide-react';

import type { AiExtractionResult } from '@/features/achievements/types/achievement.types';

interface OcrOutputPanelProps {
  idPrefix: string;
  output?: AiExtractionResult['ocrOutput'] | null;
}

export function OcrOutputPanel({ idPrefix, output }: OcrOutputPanelProps) {
  const pages = output?.pages ?? [];

  return (
    <details className="group border-line-strong mt-3 overflow-hidden rounded-lg border bg-white">
      <summary className="text-accent hover:bg-surface-2 focus-visible:ring-accent/30 flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold transition focus-visible:ring-3 focus-visible:outline-none focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <ScanText aria-hidden="true" className="size-4" />
          Xem văn bản OCR ({pages.length} trang)
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="border-line-strong bg-bg border-t p-4">
        <p className="text-fg-subtle text-xs leading-5">
          Đây là văn bản thô worker đọc được trước khi phân loại và điền dữ liệu thành tích.
        </p>

        {pages.length === 0 ? (
          <div className="bg-warn-soft text-warn mt-3 flex items-start gap-2 rounded-lg p-3 text-sm">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p>
              Không có văn bản OCR. Tệp có thể đang dùng lớp văn bản PDF hoặc OCR không nhận diện
              được nội dung.
            </p>
          </div>
        ) : (
          <div className="mt-3 grid gap-3">
            {pages.map((page) => {
              const headingId = `ocr-page-${idPrefix}-${page.page}`;
              return (
                <section
                  key={page.page}
                  aria-labelledby={headingId}
                  className="border-line overflow-hidden rounded-lg border bg-white"
                >
                  <div className="border-line flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
                    <h4 id={headingId} className="text-fg text-sm font-semibold">
                      Trang {page.page}
                    </h4>
                    <span className="text-fg-subtle text-xs">
                      Độ tin cậy:{' '}
                      {page.averageConfidence === null
                        ? 'không có'
                        : `${Math.round(page.averageConfidence * 100)}%`}
                    </span>
                  </div>
                  <pre
                    tabIndex={0}
                    className="text-fg-muted focus-visible:ring-accent/30 max-h-72 overflow-auto p-3 font-mono text-xs leading-5 break-words whitespace-pre-wrap focus-visible:ring-3 focus-visible:outline-none focus-visible:ring-inset"
                  >
                    {page.text || '(OCR không trả về ký tự nào)'}
                  </pre>
                  {(page.discardedLineCount > 0 || page.truncated) && (
                    <div className="border-line bg-warn-soft text-warn border-t px-3 py-2 text-xs">
                      {page.discardedLineCount > 0 && (
                        <span>Đã loại {page.discardedLineCount} dòng có độ tin cậy thấp. </span>
                      )}
                      {page.truncated && <span>Nội dung hiển thị đã bị cắt bớt.</span>}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
        {output?.truncated && (
          <div className="bg-warn-soft text-warn mt-3 flex items-start gap-2 rounded-lg p-3 text-xs">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p>Chỉ hiển thị 100 trang OCR đầu tiên để giới hạn kích thước dữ liệu trả về.</p>
          </div>
        )}
      </div>
    </details>
  );
}
