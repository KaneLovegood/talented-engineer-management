import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

export interface ExportClassAppendixPdfOptions {
  fileName?: string;
  orientation?: 'portrait' | 'landscape';
}

export interface ExportPdfResult {
  blob: Blob;
  file: File;
  download: () => void;
}

/**
 * Xuất danh sách sinh viên lớp theo mẫu Phụ lục 2 sang file PDF chuẩn A4.
 * Hỗ trợ xuất từng trang A4 riêng biệt tránh việc cắt ngang dòng kẻ bảng biểu.
 */
export async function exportClassAppendixPdf(
  pageElements: Array<HTMLElement | null | undefined>,
  options: ExportClassAppendixPdfOptions = {},
): Promise<ExportPdfResult> {
  const validElements = pageElements.filter((el): el is HTMLElement => Boolean(el));
  if (validElements.length === 0) {
    throw new Error('Không tìm thấy nội dung để xuất PDF.');
  }

  const orientation = options.orientation ?? 'portrait';
  const isLandscape = orientation === 'landscape';

  // Kích thước chuẩn khổ in A4 theo mm (Portrait: 210x297, Landscape: 297x210)
  const pageWidthMm = isLandscape ? 297 : 210;
  const pageHeightMm = isLandscape ? 210 : 297;

  // Chiều rộng & cao pixel tương ứng tại 96 DPI (Portrait: 794x1123, Landscape: 1123x794)
  const targetWidthPx = isLandscape ? 1123 : 794;
  const targetHeightPx = isLandscape ? 794 : 1123;

  const pdf = new jsPDF({
    format: 'a4',
    orientation,
    unit: 'mm',
  });

  let isFirstPage = true;

  for (const el of validElements) {
    const canvas = await html2canvas(el, {
      backgroundColor: '#ffffff',
      logging: false,
      scale: 2,
      useCORS: true,
      onclone: (clonedDoc, clonedEl) => {
        // Đảm bảo luôn xuất PDF nền trắng mực đen kể cả khi giao diện đang ở chế độ tối
        clonedDoc.documentElement.classList.remove('dark');
        clonedEl.classList.add('kstn-paper-light');
        // Đảm bảo định dạng chuẩn A4 không bị phụ thuộc vào kích thước màn hình preview
        clonedEl.style.setProperty('width', `${targetWidthPx}px`, 'important');
        clonedEl.style.setProperty('max-width', `${targetWidthPx}px`, 'important');
        clonedEl.style.setProperty('min-width', `${targetWidthPx}px`, 'important');
        clonedEl.style.setProperty('height', `${targetHeightPx}px`, 'important');
        clonedEl.style.setProperty('max-height', `${targetHeightPx}px`, 'important');
        clonedEl.style.setProperty('min-height', `${targetHeightPx}px`, 'important');
        clonedEl.style.setProperty('box-sizing', 'border-box', 'important');
        clonedEl.style.setProperty('background-color', '#ffffff', 'important');
        clonedEl.style.setProperty('color', '#000000', 'important');
        clonedEl.style.setProperty('box-shadow', 'none', 'important');
        clonedEl.style.setProperty('border', 'none', 'important');
        clonedEl.style.setProperty('margin', '0 auto', 'important');
      },
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.98);

    if (!isFirstPage) {
      pdf.addPage('a4', orientation);
    } else {
      isFirstPage = false;
    }

    // Luôn khớp chính xác toàn bộ trang A4 không biến dạng
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  const rawFileName = options.fileName ?? 'Phu_luc_2_Danh_sach_sinh_vien_trung_tuyen.pdf';
  const safeName = rawFileName.endsWith('.pdf') ? rawFileName : `${rawFileName}.pdf`;
  const blob = pdf.output('blob');
  const file = new File([blob], safeName, { type: 'application/pdf' });

  return {
    blob,
    download: () => {
      pdf.save(safeName);
    },
    file,
  };
}
