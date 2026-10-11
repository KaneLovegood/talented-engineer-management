import type { CreateNotificationInput } from '../notification.types';

export function escapeHtml(str?: string): string {
  if (!str) {
    return '';
  }
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatMessageHtml(message: string): string {
  const rawLines = message
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const htmlLines: string[] = [];
  let inList = false;

  for (const line of rawLines) {
    if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        htmlLines.push(
          '<ul style="margin: 8px 0 16px 0; padding-left: 20px; color: #334155; line-height: 1.6;">',
        );
        inList = true;
      }
      const itemContent = line.replace(/^[-*]\s+/, '');
      htmlLines.push(
        `<li style="margin-bottom: 6px; font-size: 14px;">${escapeHtml(itemContent)}</li>`,
      );
    } else {
      if (inList) {
        htmlLines.push('</ul>');
        inList = false;
      }
      htmlLines.push(
        `<p style="margin: 0 0 12px 0; font-size: 15px; line-height: 1.6; color: #334155;">${escapeHtml(line)}</p>`,
      );
    }
  }

  if (inList) {
    htmlLines.push('</ul>');
  }

  return htmlLines.join('\n');
}

export function getBadgeHtml(type?: string): string {
  switch (type) {
    case 'APPLICATION_APPROVED':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #047857; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 9999px; margin-bottom: 16px;">Đã duyệt hồ sơ</span>';
    case 'APPLICATION_NEEDS_SUPPLEMENT':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #b45309; background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 9999px; margin-bottom: 16px;">Cần bổ sung minh chứng</span>';
    case 'APPLICATION_SUBMITTED':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #1d4ed8; background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 9999px; margin-bottom: 16px;">Hồ sơ mới</span>';
    case 'APPLICATION_RESUBMITTED':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #92400e; background-color: #fffbeb; border: 1px solid #fde68a; border-radius: 9999px; margin-bottom: 16px;">Hồ sơ cập nhật</span>';
    case 'CYCLE_OPENED':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #1d4ed8; background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 9999px; margin-bottom: 16px;">Đợt tuyển sinh mới</span>';
    case 'STUDENT_ADDED_TO_CLASS':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #047857; background-color: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 9999px; margin-bottom: 16px;">Phân lớp học</span>';
    case 'STUDENT_REMOVED_FROM_CLASS':
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #b91c1c; background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 9999px; margin-bottom: 16px;">Rút khỏi lớp</span>';
    default:
      return '<span style="display: inline-block; padding: 4px 12px; font-size: 12px; font-weight: 600; color: #475569; background-color: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 9999px; margin-bottom: 16px;">Thông báo</span>';
  }
}

export function getDetailsBoxHtml(data?: Record<string, any>, type?: string): string {
  if (!data) {
    return '';
  }
  const rows: string[] = [];

  if (data.programName) {
    rows.push(`
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 140px; vertical-align: top;">Chương trình:</td>
          <td style="padding: 6px 0; color: #0f172a; font-size: 14px; font-weight: 600; vertical-align: top;">${escapeHtml(String(data.programName))}</td>
        </tr>
      `);
  }

  if (data.className) {
    const classDisplay = data.classCode
      ? `${String(data.className)} (${String(data.classCode)})`
      : String(data.className);
    rows.push(`
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 140px; vertical-align: top;">Lớp học:</td>
          <td style="padding: 6px 0; color: #0f172a; font-size: 14px; font-weight: 600; vertical-align: top;">${escapeHtml(classDisplay)}</td>
        </tr>
      `);
  }

  if (data.cycleName) {
    rows.push(`
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 140px; vertical-align: top;">Đợt xét tuyển:</td>
          <td style="padding: 6px 0; color: #0f172a; font-size: 14px; font-weight: 600; vertical-align: top;">${escapeHtml(String(data.cycleName))}</td>
        </tr>
      `);
  }

  if (data.score !== undefined && type === 'APPLICATION_APPROVED') {
    const scoreNum = Number(data.score);
    const scoreStr = isNaN(scoreNum) ? String(data.score) : scoreNum.toFixed(2);
    rows.push(`
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 140px; vertical-align: top;">Điểm xét tuyển:</td>
          <td style="padding: 6px 0; color: #1a428a; font-size: 15px; font-weight: 700; vertical-align: top;">${scoreStr} điểm</td>
        </tr>
      `);
  }

  if (data.result && type === 'APPLICATION_APPROVED') {
    const resultText =
      data.result === 'ADMITTED'
        ? 'Trúng tuyển'
        : data.result === 'PASS'
          ? 'Đạt'
          : data.result === 'REJECTED'
            ? 'Không trúng tuyển'
            : String(data.result);
    rows.push(`
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 140px; vertical-align: top;">Kết quả:</td>
          <td style="padding: 6px 0; color: #059669; font-size: 14px; font-weight: 700; vertical-align: top;">${escapeHtml(resultText)}</td>
        </tr>
      `);
  }

  if (data.reason) {
    rows.push(`
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-size: 14px; width: 140px; vertical-align: top;">Lý do / Ghi chú:</td>
          <td style="padding: 6px 0; color: #0f172a; font-size: 14px; font-weight: 600; vertical-align: top;">${escapeHtml(String(data.reason))}</td>
        </tr>
      `);
  }

  if (rows.length === 0) {
    return '';
  }

  return `
      <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 18px; margin: 20px 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="100%">
          <tbody>
            ${rows.join('')}
          </tbody>
        </table>
      </div>
    `;
}

export function buildNotificationEmailHtml(input: CreateNotificationInput): string {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const badgeHtml = getBadgeHtml(input.type);
  const formattedMessage = formatMessageHtml(input.message);
  const detailsBoxHtml = getDetailsBoxHtml(input.data, input.type);

  let actionButtonHtml = '';
  if (input.data?.applicationId) {
    actionButtonHtml = `
        <div style="margin-top: 24px; margin-bottom: 8px;">
          <a href="${frontendUrl}/dashboard/applications"
             style="display: inline-block; background-color: #1a428a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; text-align: center; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);">
            Xem chi tiết hồ sơ &rarr;
          </a>
        </div>
      `;
  } else if (
    input.type === 'STUDENT_ADDED_TO_CLASS' ||
    input.type === 'STUDENT_REMOVED_FROM_CLASS' ||
    input.data?.classId
  ) {
    actionButtonHtml = `
        <div style="margin-top: 24px; margin-bottom: 8px;">
          <a href="${frontendUrl}/dashboard/my-class"
             style="display: inline-block; background-color: #1a428a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; text-align: center; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);">
            Xem thông tin lớp học &rarr;
          </a>
        </div>
      `;
  }

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;">
  <div style="background-color: #f1f5f9; padding: 32px 16px; min-height: 100%;">
    <table align="center" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
      <!-- Header Banner -->
      <tr>
        <td style="background-color: #1a428a; padding: 24px 32px; text-align: left; border-bottom: 3px solid #d97706;">
          <div style="font-size: 11px; font-weight: 600; color: #bfdbfe; text-transform: uppercase; letter-spacing: 0.8px; margin-bottom: 4px;">
            Trường Đại học Công nghiệp TP. Hồ Chí Minh
          </div>
          <div style="font-size: 18px; font-weight: 700; color: #ffffff; letter-spacing: 0.3px; line-height: 1.3;">
            Chương trình Kỹ sư Tài năng (KSTN)
          </div>
          <div style="font-size: 12px; color: #93c5fd; margin-top: 2px;">
            Khoa Công nghệ Thông tin
          </div>
        </td>
      </tr>
      <!-- Body -->
      <tr>
        <td style="padding: 32px 32px 24px 32px;">
          ${badgeHtml}
          <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #0f172a; line-height: 1.4;">
            ${escapeHtml(input.title)}
          </h2>
          <div style="margin-bottom: 16px;">
            ${formattedMessage}
          </div>
          ${detailsBoxHtml}
          ${actionButtonHtml}
        </td>
      </tr>
      <!-- Footer -->
      <tr>
        <td style="padding: 20px 32px 28px 32px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; line-height: 1.6;">
          <p style="margin: 0 0 4px 0; font-weight: 600; color: #475569;">
            Hệ thống Quản lý Kỹ sư Tài năng - KSTN FIT IUH
          </p>
          <p style="margin: 0 0 8px 0; font-size: 11px; color: #94a3b8;">
            Đây là email thông báo tự động từ hệ thống. Vui lòng không phản hồi trực tiếp vào địa chỉ email này.
          </p>
          <p style="margin: 0; color: #cbd5e1; font-size: 11px;">
            © ${new Date().getFullYear()} Khoa Công nghệ Thông tin - Trường Đại học Công nghiệp TP.HCM
          </p>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}
