import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

export interface ExportPdfResult {
  blob: Blob;
  file: File;
  download: () => void;
}

/**
 * Xuất tài liệu Đơn xét tuyển và Lộ trình học tập sang định dạng PDF chuẩn A4.
 * Tự động phân trang cho từng tài liệu (Đơn đăng ký -> Lộ trình học tập).
 */
export async function exportApplicationAndStudyPlanPdf(
  elements: Array<HTMLElement | null | undefined>,
  fileName = 'Don_dang_ky_va_Lo_trinh_KSTN.pdf',
): Promise<ExportPdfResult> {
  const validElements = elements.filter((el): el is HTMLElement => Boolean(el));
  if (validElements.length === 0) {
    throw new Error('Không tìm thấy nội dung để xuất PDF.');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  let isFirstPage = true;

  for (const el of validElements) {
    const isApplicationLetter =
      el.id.includes('letter') ||
      el.id === 'kstn-application-letter' ||
      el.id === 'kstn-export-full-letter' ||
      el.id === 'kstn-export-reviewer-letter';

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      onclone: (clonedDoc, clonedEl) => {
        // 0. Hiện lại tài liệu đang bị ẩn bởi toggle xem trước (chỉ trong bản clone
        // để xuất PDF luôn đủ cả Đơn xét tuyển + Kế hoạch học tập).
        clonedDoc.querySelectorAll('[data-preview-doc].hidden').forEach((node) => {
          if (node instanceof HTMLElement) {
            node.style.setProperty('display', 'block', 'important');
          }
        });

        // 1. Reset any offscreen positioning from parent containers in the clone
        let parent: HTMLElement | null = clonedEl;
        while (parent && parent !== clonedDoc.body) {
          if (
            parent.style.position === 'fixed' ||
            (parent.style.left && parent.style.left.includes('-'))
          ) {
            parent.style.position = 'static';
            parent.style.left = '0';
            parent.style.visibility = 'visible';
          }
          parent = parent.parentElement;
        }

        // 2. Định dạng kích thước chuẩn khổ in A4 (794px tại 96 DPI tương ứng 210mm)
        // Bỏ khung preview, viền card, bóng đổ và áp dụng lề in chuẩn văn bản hành chính Việt Nam (Nghị định 30/2020/NĐ-CP)
        const candidateElements = [
          clonedEl,
          ...Array.from(
            clonedDoc.querySelectorAll(
              '#kstn-application-letter, #kstn-export-full-letter, #kstn-export-reviewer-letter, #kstn-study-plan-document, #kstn-export-reviewer-plan, article',
            ),
          ),
        ];

        for (const item of candidateElements) {
          if (item instanceof HTMLElement) {
            item.style.setProperty('width', '794px', 'important');
            item.style.setProperty('max-width', '794px', 'important');
            item.style.setProperty('min-width', '794px', 'important');
            item.style.setProperty('box-sizing', 'border-box', 'important');
            item.style.setProperty('background-color', '#ffffff', 'important');
            item.style.setProperty('border', 'none', 'important');
            item.style.setProperty('border-top', 'none', 'important');
            item.style.setProperty('border-bottom', 'none', 'important');
            item.style.setProperty('border-left', 'none', 'important');
            item.style.setProperty('border-right', 'none', 'important');
            item.style.setProperty('box-shadow', 'none', 'important');
            item.style.setProperty('outline', 'none', 'important');
            item.style.setProperty('margin', '0 auto', 'important');
            item.style.setProperty('padding', '32px 48px 24px 48px', 'important');
          }
        }

        // 3. Chuyển đổi các thẻ span đường kẻ chấm dot-leader (border-dotted) thành các chấm ký tự text thực.
        // Chỉ áp dụng cho thẻ span rỗng (leader lines), tuyệt đối không ghi đè container hoặc phần tử có nội dung
        const dottedSpans = clonedDoc.querySelectorAll(
          'span.border-dotted, span[data-dotted-leader], span.border-b.border-dotted',
        );
        dottedSpans.forEach((span) => {
          if (
            span instanceof HTMLElement &&
            span.tagName.toLowerCase() === 'span' &&
            span.children.length === 0 &&
            !span.textContent?.trim()
          ) {
            span.style.setProperty('border', 'none', 'important');
            span.style.setProperty('border-bottom', 'none', 'important');
            span.style.setProperty('overflow', 'hidden', 'important');
            span.style.setProperty('white-space', 'nowrap', 'important');
            span.style.setProperty('color', '#64748b', 'important');
            span.style.setProperty('font-size', '11pt', 'important');
            span.style.setProperty('letter-spacing', '3px', 'important');
            span.style.setProperty('line-height', '1', 'important');
            span.style.setProperty('user-select', 'none', 'important');
            span.textContent =
              '........................................................................................................................';
          }
        });
      },
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const imgHeight = (canvas.height * pageWidth) / canvas.width;

    if (!isFirstPage) {
      pdf.addPage();
    } else {
      isFirstPage = false;
    }

    // Đơn xin xét tuyển (Phụ lục 1) và Bản kế hoạch học tập theo quy chuẩn hành chính ưu tiên vừa vặn trên 1 trang A4.
    // Ngưỡng co trang an toàn (1.35x cho đơn, 1.25x cho kế hoạch) đảm bảo tài liệu không bao giờ bị cắt rớt 1-2 dòng sang trang 2.
    const fitsSinglePageThreshold = isApplicationLetter ? pageHeight * 1.35 : pageHeight * 1.25;

    // Trường hợp 1: Nội dung vừa khít hoặc ngắn hơn 1 trang A4
    if (imgHeight <= pageHeight) {
      pdf.addImage(imgData, 'JPEG', 0, 0, pageWidth, imgHeight);
    }
    // Trường hợp 2: Chiều cao tràn trang nhẹ (hoặc là Đơn xét tuyển 1 trang)
    // Tự động co tỷ lệ (scale) vừa khít 1 trang A4, tránh tràn 1 dòng kẻ hay khoảng trắng sang trang 2
    else if (imgHeight <= fitsSinglePageThreshold || isApplicationLetter) {
      const scale = pageHeight / imgHeight;
      const renderWidth = pageWidth * scale;
      const offsetX = (pageWidth - renderWidth) / 2;
      pdf.addImage(imgData, 'JPEG', offsetX, 0, renderWidth, pageHeight);
    }
    // Trường hợp 3: Tài liệu nhiều trang thực sự (Lộ trình học tập nhiều học kỳ)
    else {
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'JPEG', 0, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft > 20) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, pageWidth, imgHeight);
        heightLeft -= pageHeight;
      }
    }
  }

  const blob = pdf.output('blob');
  const safeName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const file = new File([blob], safeName, { type: 'application/pdf' });

  return {
    blob,
    file,
    download: () => {
      pdf.save(safeName);
    },
  };
}
