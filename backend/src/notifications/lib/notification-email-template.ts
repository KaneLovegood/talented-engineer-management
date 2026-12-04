import type { CreateNotificationInput } from '../notification.types';

function escapeHtml(str?: string): string {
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

function formatMessageHtml(message: string): string {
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
          '<ul style="margin:8px 0 14px 0;padding-left:20px;color:#334155;line-height:1.6;">',
        );
        inList = true;
      }
      const itemContent = line.replace(/^[-*]\s+/, '');
      htmlLines.push(
        `<li style="margin-bottom:6px;font-size:14px;color:#334155;">${escapeHtml(itemContent)}</li>`,
      );
    } else {
      if (inList) {
        htmlLines.push('</ul>');
        inList = false;
      }
      htmlLines.push(
        `<p style="margin:0 0 12px 0;font-size:15px;line-height:1.65;color:#334155;word-break:break-word;">${escapeHtml(line)}</p>`,
      );
    }
  }

  if (inList) {
    htmlLines.push('</ul>');
  }

  return htmlLines.join('\n');
}

function getBadgeHtml(type?: string): string {
  const baseStyle =
    'display:inline-block;padding:4px 12px;font-size:12px;font-weight:600;border-radius:9999px;line-height:1.3;';
  switch (type) {
    case 'APPLICATION_APPROVED':
      return `<span style="${baseStyle}color:#047857;background-color:#ecfdf5;border:1px solid #a7f3d0;">Đã duyệt hồ sơ</span>`;
    case 'APPLICATION_NEEDS_SUPPLEMENT':
      return `<span style="${baseStyle}color:#b45309;background-color:#fffbeb;border:1px solid #fde68a;">Cần bổ sung minh chứng</span>`;
    case 'APPLICATION_SUBMITTED':
      return `<span style="${baseStyle}color:#1d4ed8;background-color:#eff6ff;border:1px solid #bfdbfe;">Hồ sơ mới</span>`;
    case 'APPLICATION_RESUBMITTED':
      return `<span style="${baseStyle}color:#92400e;background-color:#fffbeb;border:1px solid #fde68a;">Hồ sơ cập nhật</span>`;
    case 'CYCLE_OPENED':
      return `<span style="${baseStyle}color:#1d4ed8;background-color:#eff6ff;border:1px solid #bfdbfe;">Đợt tuyển sinh mới</span>`;
    case 'STUDENT_ADDED_TO_CLASS':
      return `<span style="${baseStyle}color:#047857;background-color:#ecfdf5;border:1px solid #a7f3d0;">Phân lớp học</span>`;
    case 'APPLICATION_REMINDER':
      return `<span style="${baseStyle}color:#b45309;background-color:#fffbeb;border:1px solid #fde68a;">Nhắc nhở nộp hồ sơ</span>`;
    case 'STUDENT_REMOVED_FROM_CLASS':
      return `<span style="${baseStyle}color:#b91c1c;background-color:#fef2f2;border:1px solid #fecaca;">Điều chỉnh lớp học</span>`;
    case 'CYCLE_PROPOSAL_SUBMITTED':
    case 'CYCLE_PROPOSAL_FORWARDED':
    case 'CYCLE_PROPOSAL_DECIDED_BY_RECTOR':
    case 'CYCLE_PROPOSAL_RESULT_RETURNED':
    case 'CYCLE_PROPOSAL_APPROVED_BY_RECTOR':
    case 'CYCLE_PROPOSAL_REJECTED':
      return `<span style="${baseStyle}color:#1d4ed8;background-color:#eff6ff;border:1px solid #bfdbfe;">Phê duyệt danh sách</span>`;
    default:
      return `<span style="${baseStyle}color:#475569;background-color:#f1f5f9;border:1px solid #e2e8f0;">Thông báo</span>`;
  }
}

interface DetailItem {
  label: string;
  value: string;
  valueColor?: string;
}

function buildDetailItems(data?: Record<string, any>, type?: string): DetailItem[] {
  if (!data) {
    return [];
  }
  const items: DetailItem[] = [];

  if (data.programName) {
    items.push({ label: 'Chương trình', value: String(data.programName) });
  }
  if (data.cohort) {
    items.push({ label: 'Khóa áp dụng', value: String(data.cohort) });
  }
  if (data.cycleName) {
    items.push({ label: 'Đợt xét tuyển', value: String(data.cycleName) });
  }
  if (data.className) {
    const classDisplay = data.classCode
      ? `${String(data.className)} (${String(data.classCode)})`
      : String(data.className);
    items.push({ label: 'Lớp học', value: classDisplay });
  }
  if (data.deadline) {
    items.push({
      label: 'Hạn nộp hồ sơ',
      value: String(data.deadline),
      valueColor: '#b45309',
    });
  }
  if (data.score !== undefined && type === 'APPLICATION_APPROVED') {
    const scoreNum = Number(data.score);
    const scoreStr = Number.isNaN(scoreNum) ? String(data.score) : scoreNum.toFixed(2);
    items.push({
      label: 'Điểm xét tuyển',
      value: `${scoreStr} điểm`,
      valueColor: '#1a428a',
    });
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
    items.push({
      label: 'Kết quả',
      value: resultText,
      valueColor: '#047857',
    });
  }
  if (data.reason) {
    items.push({ label: 'Lý do / Ghi chú', value: String(data.reason) });
  }

  return items;
}

/**
 * Renders stacked label-over-value rows inside a soft card so long Vietnamese
 * program/cycle names never wrap word-by-word on 375px mobile screens (Outlook iOS,
 * Gmail App, Apple Mail).
 */
function buildDetailsCardHtml(data?: Record<string, any>, type?: string): string {
  const items = buildDetailItems(data, type);
  if (items.length === 0) {
    return '';
  }

  const rowsHtml = items
    .map((item, index) => {
      const topBorder = index > 0 ? 'border-top:1px solid #e2e8f0;' : '';
      const paddingTop = index > 0 ? '10px' : '0';
      const paddingBottom = index < items.length - 1 ? '10px' : '0';
      const valueColor = item.valueColor ?? '#0f172a';
      return `
        <tr>
          <td style="padding:${paddingTop} 0 ${paddingBottom} 0;${topBorder}">
            <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.4px;color:#64748b;margin:0 0 3px 0;line-height:1.3;">
              ${escapeHtml(item.label)}
            </div>
            <div style="font-size:14px;font-weight:600;color:${valueColor};line-height:1.5;word-break:break-word;">
              ${escapeHtml(item.value)}
            </div>
          </td>
        </tr>`;
    })
    .join('');

  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" class="kstn-detail-card" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin:18px 0 20px 0;">
      <tr>
        <td style="padding:14px 16px;">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
            <tbody>${rowsHtml}</tbody>
          </table>
        </td>
      </tr>
    </table>`;
}

function resolveActionButton(
  input: CreateNotificationInput,
  frontendUrl: string,
): { href: string; label: string } | null {
  if (input.data?.applicationId) {
    return {
      href: `${frontendUrl}/dashboard/applications`,
      label: 'Xem chi tiết hồ sơ &rarr;',
    };
  }
  if (input.type === 'CYCLE_OPENED') {
    return {
      href: `${frontendUrl}/dashboard/cycles`,
      label: 'Xem đợt xét tuyển &rarr;',
    };
  }
  if (input.type === 'APPLICATION_REMINDER') {
    return {
      href: `${frontendUrl}/dashboard/applications`,
      label: 'Hoàn tất nộp hồ sơ &rarr;',
    };
  }
  if (
    input.type === 'STUDENT_ADDED_TO_CLASS' ||
    input.type === 'STUDENT_REMOVED_FROM_CLASS' ||
    input.data?.classId
  ) {
    return {
      href: `${frontendUrl}/dashboard/my-class`,
      label: 'Xem thông tin lớp học &rarr;',
    };
  }
  if (input.type?.startsWith('CYCLE_PROPOSAL_') && input.data?.cycleId) {
    return {
      href: `${frontendUrl}/dashboard/final-results/${encodeURIComponent(String(input.data.cycleId))}`,
      label: 'Xem danh sách phê duyệt &rarr;',
    };
  }
  return null;
}

/**
 * Builds clean, mobile-first notification body HTML meant to be placed directly
 * inside `buildIuhEmailLayout()` (no nested outer card or duplicate header/footer).
 */
export function buildNotificationEmailHtml(input: CreateNotificationInput): string {
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const badgeHtml = getBadgeHtml(input.type);
  const formattedMessage = formatMessageHtml(input.message);
  const detailsCardHtml = buildDetailsCardHtml(input.data, input.type);
  const cta = resolveActionButton(input, frontendUrl);

  const actionButtonHtml = cta
    ? `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin:20px 0 6px 0;">
        <tr>
          <td align="left">
            <a href="${cta.href}" class="kstn-cta-btn" style="display:inline-block;background-color:#1a428a;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;text-align:center;line-height:1.3;">
              ${cta.label}
            </a>
          </td>
        </tr>
      </table>`
    : '';

  return `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;">
  <div style="margin:0 0 12px 0;">
    ${badgeHtml}
  </div>
  <h1 class="kstn-email-title" style="margin:0 0 14px 0;font-size:21px;font-weight:700;color:#0f172a;line-height:1.35;word-break:break-word;">
    ${escapeHtml(input.title)}
  </h1>
  <div style="margin:0 0 4px 0;">
    ${formattedMessage}
  </div>
  ${detailsCardHtml}
  ${actionButtonHtml}
  <p style="margin:22px 0 0 0;padding-top:14px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.55;color:#64748b;">
    Đây là email tự động từ Hệ thống Quản lý Kỹ sư Tài năng (KSTN) — Khoa Công nghệ Thông tin, Trường Đại học Công nghiệp TP.HCM. Vui lòng không phản hồi trực tiếp email này.
  </p>
</div>`;
}
