import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

import type {
  CycleProposalCandidate,
  CycleProposalDetail,
} from '@/features/admission-cycles/types/admission-cycle.types';

export interface ExportPdfResult {
  blob: Blob;
  download: () => void;
  file: File;
}

export async function exportProposalAppendixPdf(
  pageElements: Array<HTMLElement | null | undefined>,
  options: { fileName?: string; orientation?: 'portrait' | 'landscape' } = {},
): Promise<ExportPdfResult> {
  const validElements = pageElements.filter((el): el is HTMLElement => Boolean(el));
  if (validElements.length === 0) {
    throw new Error('Không tìm thấy nội dung để xuất PDF.');
  }

  const orientation = options.orientation ?? 'landscape';
  const isLandscape = orientation === 'landscape';

  const pdf = new jsPDF({
    format: 'a4',
    orientation,
    unit: 'mm',
  });

  const targetWidthPx = isLandscape ? 1123 : 794;
  let isFirstPage = true;

  for (const el of validElements) {
    const canvas = await html2canvas(el, {
      backgroundColor: '#ffffff',
      logging: false,
      scale: 2,
      useCORS: true,
      onclone: (_clonedDoc, clonedEl) => {
        clonedEl.style.setProperty('width', `${targetWidthPx}px`, 'important');
        clonedEl.style.setProperty('max-width', `${targetWidthPx}px`, 'important');
        clonedEl.style.setProperty('min-width', `${targetWidthPx}px`, 'important');
        clonedEl.style.setProperty('box-sizing', 'border-box', 'important');
        clonedEl.style.setProperty('background-color', '#ffffff', 'important');
        clonedEl.style.setProperty('box-shadow', 'none', 'important');
        clonedEl.style.setProperty('border', 'none', 'important');
      },
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const pageWidthMm = isLandscape ? 297 : 210;
    const pageHeightMm = isLandscape ? 210 : 297;

    if (!isFirstPage) {
      pdf.addPage('a4', orientation);
    }
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
    isFirstPage = false;
  }

  const fileName = options.fileName ?? 'Phu_luc_2_Danh_sach_trung_tuyen.pdf';
  const blob = pdf.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });

  return {
    blob,
    download: () => pdf.save(fileName),
    file,
  };
}

export function exportProposalAppendixExcel(
  proposalDetail: CycleProposalDetail,
  candidatesToExport?: CycleProposalCandidate[],
): void {
  const candidates = candidatesToExport ?? proposalDetail.candidates;
  const cycle = proposalDetail.cycle;
  const proposal = proposalDetail.proposal;

  const title = `DANH SÁCH SINH VIÊN TRÚNG TUYỂN CHƯƠNG TRÌNH KỸ SƯ / CỬ NHÂN TÀI NĂNG`;
  const subTitle = `Đợt: ${cycle.name} - Năm học: ${cycle.academicYear} - Chỉ tiêu: ${cycle.quota ?? 'Không giới hạn'}`;
  const decisionNo = proposal.rectorDecisionNo
    ? `Quyết định số: ${proposal.rectorDecisionNo}`
    : 'Dự thảo chưa phê duyệt';

  // Neutralize CSV formula injection (CWE-1236) and escape quotes
  const escapeCsv = (value: string | number | null | undefined): string => {
    if (value === null || value === undefined) {
      return '""';
    }
    let str = String(value);
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  // Build CSV with UTF-8 BOM
  const headers = [
    'STT',
    'Mã số sinh viên',
    'Họ và tên',
    'Lớp',
    'Ngành / Chuyên ngành',
    'Kết quả học tập',
    'Chứng chỉ ngoại ngữ',
    'Kết quả rèn luyện',
    'Thành tích NCKH',
    'Tổng điểm',
    'Xếp hạng',
    'Kết quả đề xuất',
    'Ghi chú',
  ];

  const rows = candidates.map((c) => [
    escapeCsv(c.stt),
    escapeCsv(c.studentCode),
    escapeCsv(c.name),
    escapeCsv(c.className),
    escapeCsv(c.major),
    escapeCsv(c.academicScore),
    escapeCsv(c.languageCert),
    escapeCsv(c.conductScore),
    escapeCsv(c.researchAchievements),
    escapeCsv(c.totalScore),
    escapeCsv(c.rank ?? ''),
    escapeCsv(c.recommendationStatus),
    escapeCsv(c.note),
  ]);

  const csvContent = `\uFEFF${[
    escapeCsv(title),
    escapeCsv(subTitle),
    escapeCsv(decisionNo),
    '',
    headers.map(escapeCsv).join(','),
    ...rows.map((r) => r.join(',')),
    '',
    `${escapeCsv('ĐẠI DIỆN PHÒNG ĐÀO TẠO')},,${escapeCsv('TRƯỞNG ĐƠN VỊ ĐÀO TẠO')},,,${escapeCsv('BAN GIÁM HIỆU PHÊ DUYỆT')}`,
    `${escapeCsv(proposal.academicAffairsReviewedBy?.name || '')},,${escapeCsv(proposal.proposedBy?.name || '')},,,${escapeCsv(proposal.rectorSignerName || '')}`,
  ].join('\r\n')}`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeName = cycle.name.replace(/[/\\?%*:|"<>]/g, '-').replace(/\s+/g, '_');
  const a = document.createElement('a');
  a.href = url;
  a.download = `Phu_luc_2_Danh_sach_trung_tuyen_${safeName}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
