'use client';

import { FileText, RectangleHorizontal, RectangleVertical } from 'lucide-react';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

import type { MobileDocumentLayoutMode } from '@/components/ui/a4-mobile-viewport';
import {
  FullscreenA4Stage,
  FullscreenDocumentModal,
  type FullscreenDocumentTab,
} from '@/components/ui/fullscreen-document-modal';
import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { CandidateStudentSummaryModal } from '@/features/final-results/components/candidate-student-summary-modal';
import { ProposalAppendixDocument } from '@/features/final-results/components/proposal-appendix-document';
import {
  buildProposalAppendixMeta,
  type ProposalPaperOrientation,
} from '@/features/final-results/lib/proposal-appendix-helpers';
import { exportClassAppendixPdf } from '@/features/programs/utils/export-class-appendix-pdf';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { useKeepPaperWhite } from '@/hooks/use-keep-paper-white';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

const A4_LANDSCAPE_WIDTH_PX = 1123;

export interface ProposalPaperFullscreenModalProps {
  classId?: string | null;
  detail: CycleProposalDetail;
  initialOrientation?: ProposalPaperOrientation;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Trình xem đơn giấy Phụ lục 2 toàn màn hình:
 * - Hỗ trợ chuyển Khổ Dọc (A4) / Khổ Ngang (A4), phóng to/thu nhỏ, Giữ màu giấy, In trang & Tải PDF.
 * - Trên điện thoại: hỗ trợ chuyển Bố cục in (A4 thu phóng chụm/chạm đúp) ↔ Đọc di động dễ đọc.
 */
export function ProposalPaperFullscreenModal({
  classId,
  detail,
  initialOrientation = 'portrait',
  isOpen,
  onClose,
}: ProposalPaperFullscreenModalProps) {
  const [orientation, setOrientation] = useState<ProposalPaperOrientation>(initialOrientation);
  const [mobileLayoutMode, setMobileLayoutMode] = useState<MobileDocumentLayoutMode>('print');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [keepPaperWhite, setKeepPaperWhite] = useKeepPaperWhite();
  const [inspectCandidate, setInspectCandidate] = useState<CycleProposalCandidate | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const printZoneRef = useRef<HTMLDivElement | null>(null);
  const offscreenExportRef = useRef<HTMLDivElement | null>(null);
  const uid = useId().replace(/[:]/g, '_');

  useEffect(() => {
    if (isOpen) {
      setOrientation(initialOrientation);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setMobileLayoutMode('mobile');
      } else {
        setMobileLayoutMode('print');
      }
    }
  }, [initialOrientation, isOpen]);

  const documentWidth = orientation === 'landscape' ? A4_LANDSCAPE_WIDTH_PX : A4_WIDTH_PX;

  const zoom = useA4MobileZoom({
    documentWidth,
    enabled: isOpen && mobileLayoutMode === 'print',
    resetKey: `${detail.cycle.id}-${orientation}-${isOpen}`,
    viewportRef,
  });

  useEffect(() => {
    if (!zoom.isCompact && zoom.availableWidth > 0 && mobileLayoutMode === 'mobile') {
      setMobileLayoutMode('print');
    }
  }, [mobileLayoutMode, zoom.availableWidth, zoom.isCompact]);

  const effectiveLayoutMode: MobileDocumentLayoutMode = zoom.isCompact ? mobileLayoutMode : 'print';
  const meta = useMemo(() => buildProposalAppendixMeta(detail), [detail]);

  const orientationTabs = useMemo<FullscreenDocumentTab[]>(
    () => [
      {
        icon: <RectangleVertical className="size-3.5 shrink-0" aria-hidden="true" />,
        id: 'portrait',
        label: 'Khổ Dọc (A4)',
      },
      {
        icon: <RectangleHorizontal className="size-3.5 shrink-0" aria-hidden="true" />,
        id: 'landscape',
        label: 'Khổ Ngang (A4)',
      },
    ],
    [],
  );

  const handlePrint = () => {
    window.print();
  };

  const handleExportPdf = async () => {
    const sourceRoot =
      effectiveLayoutMode === 'mobile' ? offscreenExportRef.current : printZoneRef.current;
    if (!sourceRoot) {
      return;
    }
    try {
      setIsExportingPdf(true);
      const pageElements = Array.from(
        sourceRoot.querySelectorAll<HTMLElement>('.appendix-page-sheet'),
      );
      if (pageElements.length === 0) {
        notification.error('Không tìm thấy trang tài liệu để xuất PDF.');
        return;
      }
      const res = await exportClassAppendixPdf(pageElements, {
        fileName: meta.fileName,
        orientation,
      });
      res.download();
      notification.success('Đã tải xuống file PDF thành công!');
    } catch (error) {
      notification.error(
        error instanceof Error ? error.message : 'Không thể xuất file PDF danh sách.',
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const subtitle = [
    meta.primaryClassLabel,
    `${detail.candidates.length} sinh viên`,
    orientation === 'landscape' ? 'Khổ in: A4 Ngang' : 'Khổ in: A4 Dọc',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <FullscreenDocumentModal
      activeTab={orientation}
      allowReflow
      badge={
        <span className="bg-drive-blue-container text-drive-blue-on-container hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-flex">
          <FileText className="size-3" aria-hidden="true" />
          <span>Phụ lục 2</span>
        </span>
      }
      extraOverlays={
        <CandidateStudentSummaryModal
          candidate={inspectCandidate}
          classId={classId}
          cycleId={detail.cycle.id}
          onClose={() => setInspectCandidate(null)}
          onOpenedDetail={onClose}
          programId={detail.cycle.programId}
        />
      }
      isExportingPdf={isExportingPdf}
      isOpen={isOpen}
      keepPaperWhite={keepPaperWhite}
      layoutMode={effectiveLayoutMode}
      modalId={`proposal-paper-modal-${uid}`}
      onClose={onClose}
      onExportPdf={handleExportPdf}
      onKeepPaperWhiteChange={setKeepPaperWhite}
      onLayoutModeChange={setMobileLayoutMode}
      onPrint={handlePrint}
      onTabChange={(tabId) => setOrientation(tabId as ProposalPaperOrientation)}
      pageOrientation={orientation}
      printZoneId={`proposal-paper-print-${uid}`}
      printZoneRef={printZoneRef}
      subtitle={subtitle}
      suppressEscapeClose={Boolean(inspectCandidate)}
      tabs={orientationTabs}
      title={detail.cycle.name || 'Phụ lục 2 — Danh sách sinh viên'}
      viewportRef={viewportRef}
      zoom={zoom}
    >
      {effectiveLayoutMode === 'mobile' ? (
        <>
          <div
            className={cn(
              'mx-auto w-full max-w-2xl print:hidden',
              keepPaperWhite && 'kstn-paper-light',
            )}
          >
            <ProposalAppendixDocument
              detail={detail}
              layoutMode="mobile"
              onInspectCandidate={setInspectCandidate}
              orientation={orientation}
            />
          </div>
          {/* Bản A4 ẩn ngoài khung nhìn để in trang & xuất PDF vẫn đúng chuẩn A4 từ chế độ đọc di động */}
          <div
            ref={offscreenExportRef}
            aria-hidden="true"
            className="pointer-events-none fixed top-0 -left-[99999px] print:static print:left-auto"
          >
            <ProposalAppendixDocument
              detail={detail}
              layoutMode="print"
              orientation={orientation}
            />
          </div>
        </>
      ) : (
        <FullscreenA4Stage
          documentWidth={documentWidth}
          keepPaperWhite={keepPaperWhite}
          zoom={zoom}
        >
          <ProposalAppendixDocument
            detail={detail}
            layoutMode="print"
            onInspectCandidate={setInspectCandidate}
            orientation={orientation}
          />
        </FullscreenA4Stage>
      )}
    </FullscreenDocumentModal>
  );
}
