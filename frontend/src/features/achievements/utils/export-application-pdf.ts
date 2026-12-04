import html2canvas from 'html2canvas-pro';
import jsPDF from 'jspdf';

export interface ExportPdfResult {
  blob: Blob;
  file: File;
  download: () => void;
}

/**
 * Kiểm tra xem một vùng cắt canvas có thực sự chứa nội dung (chữ, nét kẻ)
 * hay chỉ là phần lề/đệm trắng thừa.
 */
function isCanvasRegionBlank(canvas: HTMLCanvasElement, startY: number, height: number): boolean {
  if (height <= 40) {
    return true;
  }
  try {
    const sampleWidth = Math.min(canvas.width, 400);
    const sampleHeight = Math.min(height, 200);
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sampleWidth;
    tempCanvas.height = sampleHeight;
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) {
      return false;
    }

    tempCtx.drawImage(canvas, 0, startY, canvas.width, height, 0, 0, sampleWidth, sampleHeight);
    const imgData = tempCtx.getImageData(0, 0, sampleWidth, sampleHeight).data;

    let nonWhitePixels = 0;
    for (let i = 0; i < imgData.length; i += 16) {
      const r = imgData[i];
      const g = imgData[i + 1];
      const b = imgData[i + 2];
      const a = imgData[i + 3];

      if (a > 30 && (r < 240 || g < 240 || b < 240)) {
        nonWhitePixels++;
        if (nonWhitePixels > 20) {
          return false;
        }
      }
    }
    return true;
  } catch {
    return false;
  }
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

  // Tạm gỡ bỏ display: none / class hidden trên các phần tử cha trong DOM thực
  // để html2canvas tính đúng kích thước thật (thay vì 0x0)
  const temporarilyUnhidden: Array<{
    element: HTMLElement;
    hadHiddenClass: boolean;
    prevDisplay: string;
  }> = [];

  try {
    for (const el of validElements) {
      let current: HTMLElement | null = el;
      while (current && current !== document.body) {
        const computed = window.getComputedStyle(current);
        const hadHidden = current.classList.contains('hidden');
        if (computed.display === 'none' || hadHidden) {
          temporarilyUnhidden.push({
            element: current,
            hadHiddenClass: hadHidden,
            prevDisplay: current.style.display,
          });
          current.style.setProperty('display', 'block', 'important');
          if (hadHidden) {
            current.classList.remove('hidden');
          }
        }
        current = current.parentElement;
      }
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const A4_WIDTH_MM = 210;
    const A4_HEIGHT_MM = 297;
    const A4_PIXEL_WIDTH = 794 * 2;
    const A4_PIXEL_HEIGHT = 1123 * 2;
    let isFirstPage = true;

    for (const el of validElements) {
      // Luôn ưu tiên chọn chính xác phần tử tài liệu (article) để không chụp nhầm khung modal
      const targetEl =
        (el.querySelector(
          '#kstn-application-letter, #kstn-study-plan-document, #kstn-export-full-letter, #kstn-export-reviewer-letter, #kstn-export-reviewer-plan, article',
        ) as HTMLElement) || el;

      const canvas = await html2canvas(targetEl, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        onclone: (clonedDoc, clonedEl) => {
          // 0. Hiện lại tài liệu đang bị ẩn bởi toggle xem trước & bỏ chế độ đọc di động để xuất chuẩn A4
          clonedDoc.querySelectorAll('[data-preview-doc].hidden').forEach((node) => {
            if (node instanceof HTMLElement) {
              node.style.setProperty('display', 'block', 'important');
            }
          });
          clonedDoc
            .querySelectorAll('.kstn-canvas-mobile-reflow, .kstn-doc-mobile-reflow')
            .forEach((node) => {
              node.classList.remove('kstn-canvas-mobile-reflow', 'kstn-doc-mobile-reflow');
            });

          // 1. Reset vị trí cha nếu có relative / fixed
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
            // Trình xem mobile thu nhỏ cả trang bằng transform; bỏ scale để PDF xuất đúng khổ A4.
            if (parent.style.transform && parent.style.transform !== 'none') {
              parent.style.transform = 'none';
              parent.style.transformOrigin = 'top left';
            }
            if (parent.classList.contains('kstn-a4-mobile-sizer')) {
              parent.style.width = 'auto';
              parent.style.height = 'auto';
            }
            parent = parent.parentElement;
          }

          // 2. Định dạng kích thước chuẩn khổ in A4 (794px tại 96 DPI tương ứng 210mm)
          // Áp dụng trực tiếp lên clonedEl để tài liệu vừa khít trang A4
          clonedEl.style.setProperty('width', '794px', 'important');
          clonedEl.style.setProperty('max-width', '794px', 'important');
          clonedEl.style.setProperty('min-width', '794px', 'important');
          clonedEl.style.setProperty('min-height', 'auto', 'important');
          clonedEl.style.setProperty('height', 'auto', 'important');
          clonedEl.style.setProperty('box-sizing', 'border-box', 'important');
          clonedEl.style.setProperty('background-color', '#ffffff', 'important');
          clonedEl.style.setProperty('border', 'none', 'important');
          clonedEl.style.setProperty('box-shadow', 'none', 'important');
          clonedEl.style.setProperty('outline', 'none', 'important');
          clonedEl.style.setProperty('margin', '0', 'important');
          clonedEl.style.setProperty('padding', '28px 40px 24px 40px', 'important');

          // Đảm bảo cả các phần tử con article / preview bên trong cũng được bỏ min-height 1123px và shadow
          const articles = clonedDoc.querySelectorAll<HTMLElement>(
            '#kstn-application-letter, #kstn-study-plan-document, #kstn-export-full-letter, #kstn-export-reviewer-letter, #kstn-export-reviewer-plan, article.kstn-a4-paper, article',
          );
          articles.forEach((art) => {
            art.style.setProperty('min-height', 'auto', 'important');
            art.style.setProperty('height', 'auto', 'important');
            art.style.setProperty('box-shadow', 'none', 'important');
            art.style.setProperty('padding', '28px 40px 24px 40px', 'important');
          });

          // 3. Chuyển đổi các thẻ span đường kẻ chấm dot-leader (border-dotted) thành các chấm ký tự text thực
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

      // Trường hợp 1: Nội dung vừa vặn trên 1 trang A4 hoặc chỉ vượt nhẹ
      // (dung sai lên tới 15% -> scale co nhẹ để trọn vẹn 1 trang, không tách trang rỗng)
      if (canvas.height <= A4_PIXEL_HEIGHT * 1.15) {
        if (!isFirstPage) {
          pdf.addPage('a4', 'portrait');
        } else {
          isFirstPage = false;
        }

        const a4Canvas = document.createElement('canvas');
        a4Canvas.width = A4_PIXEL_WIDTH;
        a4Canvas.height = A4_PIXEL_HEIGHT;
        const a4Ctx = a4Canvas.getContext('2d');
        if (a4Ctx) {
          a4Ctx.fillStyle = '#ffffff';
          a4Ctx.fillRect(0, 0, A4_PIXEL_WIDTH, A4_PIXEL_HEIGHT);

          if (canvas.height <= A4_PIXEL_HEIGHT) {
            a4Ctx.drawImage(canvas, 0, 0, A4_PIXEL_WIDTH, canvas.height);
          } else {
            const scale = A4_PIXEL_HEIGHT / canvas.height;
            const drawWidth = A4_PIXEL_WIDTH * scale;
            const offsetX = (A4_PIXEL_WIDTH - drawWidth) / 2;
            a4Ctx.drawImage(
              canvas,
              0,
              0,
              canvas.width,
              canvas.height,
              offsetX,
              0,
              drawWidth,
              A4_PIXEL_HEIGHT,
            );
          }
        }
        const pageData = a4Canvas.toDataURL('image/jpeg', 0.98);
        pdf.addImage(pageData, 'JPEG', 0, 0, A4_WIDTH_MM, A4_HEIGHT_MM);
      }
      // Trường hợp 2: Tài liệu dài thực sự (Lộ trình học tập nhiều học kỳ) -> Cắt trang theo từng khổ A4
      else {
        const totalPages = Math.ceil(canvas.height / A4_PIXEL_HEIGHT);
        for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
          const sourceY = pageIdx * A4_PIXEL_HEIGHT;
          const sourceH = Math.min(A4_PIXEL_HEIGHT, canvas.height - sourceY);

          // Nếu là trang cuối cùng (từ trang 2 trở đi) và phần dư quá bé hoặc vùng ảnh hoàn toàn trắng, bỏ qua
          if (pageIdx > 0 && pageIdx === totalPages - 1) {
            if (
              sourceH <= A4_PIXEL_HEIGHT * 0.05 ||
              isCanvasRegionBlank(canvas, sourceY, sourceH)
            ) {
              continue;
            }
          }

          if (!isFirstPage) {
            pdf.addPage('a4', 'portrait');
          } else {
            isFirstPage = false;
          }

          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = A4_PIXEL_WIDTH;
          pageCanvas.height = A4_PIXEL_HEIGHT;
          const pageCtx = pageCanvas.getContext('2d');
          if (pageCtx) {
            pageCtx.fillStyle = '#ffffff';
            pageCtx.fillRect(0, 0, A4_PIXEL_WIDTH, A4_PIXEL_HEIGHT);
            pageCtx.drawImage(
              canvas,
              0,
              sourceY,
              A4_PIXEL_WIDTH,
              sourceH,
              0,
              0,
              A4_PIXEL_WIDTH,
              sourceH,
            );
          }
          const pageData = pageCanvas.toDataURL('image/jpeg', 0.98);
          pdf.addImage(pageData, 'JPEG', 0, 0, A4_WIDTH_MM, A4_HEIGHT_MM);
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
  } finally {
    for (const item of temporarilyUnhidden) {
      if (item.hadHiddenClass) {
        item.element.classList.add('hidden');
      }
      if (item.prevDisplay) {
        item.element.style.display = item.prevDisplay;
      } else {
        item.element.style.removeProperty('display');
      }
    }
  }
}
