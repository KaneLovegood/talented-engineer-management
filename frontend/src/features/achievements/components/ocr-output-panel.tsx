import { ChevronDown, ScanText, TriangleAlert } from 'lucide-react';

import type { AiExtractionResult } from '@/features/achievements/types/achievement.types';

interface OcrOutputPanelProps {
  idPrefix: string;
  output?: AiExtractionResult['ocrOutput'] | null;
}

export function OcrOutputPanel({ idPrefix, output }: OcrOutputPanelProps) {
  const pages = output?.pages ?? [];

  return (
    <details className="group mt-3 overflow-hidden rounded-lg border border-[#c4c6d2] bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-[#002b6b] transition hover:bg-[#f2f4f7] focus-visible:ring-3 focus-visible:ring-[#395ca5]/30 focus-visible:outline-none focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <ScanText aria-hidden="true" className="size-4" />
          Xem văn bản OCR ({pages.length} trang)
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform group-open:rotate-180"
        />
      </summary>

      <div className="border-t border-[#c4c6d2] bg-[#f8f9fc] p-4">
        <p className="text-xs leading-5 text-[#5d5f68]">
          Đây là văn bản thô worker đọc được trước khi phân loại và điền dữ liệu thành tích.
        </p>

        {pages.length === 0 ? (
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#fff3e0] p-3 text-sm text-[#735a00]">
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
                  className="overflow-hidden rounded-lg border border-[#d9dbe5] bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3e5ed] px-3 py-2">
                    <h4 id={headingId} className="text-sm font-semibold text-[#191c1e]">
                      Trang {page.page}
                    </h4>
                    <span className="text-xs text-[#5d5f68]">
                      Độ tin cậy:{' '}
                      {page.averageConfidence === null
                        ? 'không có'
                        : `${Math.round(page.averageConfidence * 100)}%`}
                    </span>
                  </div>
                  <pre
                    tabIndex={0}
                    className="max-h-72 overflow-auto p-3 font-mono text-xs leading-5 break-words whitespace-pre-wrap text-[#2f3038] focus-visible:ring-3 focus-visible:ring-[#395ca5]/30 focus-visible:outline-none focus-visible:ring-inset"
                  >
                    {page.text || '(OCR không trả về ký tự nào)'}
                  </pre>
                  {(page.discardedLineCount > 0 || page.truncated) && (
                    <div className="border-t border-[#e3e5ed] bg-[#fff8e8] px-3 py-2 text-xs text-[#735a00]">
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
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#fff3e0] p-3 text-xs text-[#735a00]">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p>Chỉ hiển thị 100 trang OCR đầu tiên để giới hạn kích thước dữ liệu trả về.</p>
          </div>
        )}
      </div>
    </details>
  );
}
