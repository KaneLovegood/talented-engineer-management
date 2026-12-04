'use client';

import React, { useId, useRef, useState } from 'react';

import {
  FullscreenA4Stage,
  FullscreenDocumentModal,
} from '@/components/ui/fullscreen-document-modal';
import { exportApplicationAndStudyPlanPdf } from '@/features/achievements/utils/export-application-pdf';
import { A4_WIDTH_PX, useA4MobileZoom } from '@/hooks/use-a4-mobile-zoom';
import { useKeepPaperWhite } from '@/hooks/use-keep-paper-white';
import { notification } from '@/lib/notification';

export interface DocumentPreviewModalProps {
  children: React.ReactNode;
  exportFileName?: string;
  icon?: React.ReactNode;
  isOpen: boolean;
  onClose: () => void;
  subtitle?: string;
  title: string;
}

export function DocumentPreviewModal({
  children,
  exportFileName = 'Tai_lieu.pdf',
  icon: _icon,
  isOpen,
  onClose,
  subtitle,
  title,
}: DocumentPreviewModalProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [keepPaperWhite, setKeepPaperWhite] = useKeepPaperWhite();

  const printZoneRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const printId = useId().replace(/[:]/g, '_');

  const zoom = useA4MobileZoom({
    documentWidth: A4_WIDTH_PX,
    enabled: isOpen,
    resetKey: isOpen ? 1 : 0,
    viewportRef,
  });

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    if (!printZoneRef.current) {
      return;
    }
    setIsExporting(true);
    try {
      const res = await exportApplicationAndStudyPlanPdf([printZoneRef.current], exportFileName);
      res.download();
      notification.success('Đã tải xuống file PDF thành công!');
    } catch (err: any) {
      notification.error(err?.message || 'Không thể xuất file PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <FullscreenDocumentModal
      isExportingPdf={isExporting}
      isOpen={isOpen}
      keepPaperWhite={keepPaperWhite}
      modalId={`document-preview-modal-${printId}`}
      onClose={onClose}
      onExportPdf={handleDownload}
      onKeepPaperWhiteChange={setKeepPaperWhite}
      onPrint={handlePrint}
      printZoneId={`kstn-doc-print-zone-${printId}`}
      printZoneRef={printZoneRef}
      subtitle={subtitle}
      title={title}
      viewportRef={viewportRef}
      zoom={zoom}
    >
      <FullscreenA4Stage zoom={zoom} keepPaperWhite={keepPaperWhite}>
        {children}
      </FullscreenA4Stage>
    </FullscreenDocumentModal>
  );
}
