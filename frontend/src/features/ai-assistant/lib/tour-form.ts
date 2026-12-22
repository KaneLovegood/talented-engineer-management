import type { AiVisualStep } from '../types';
import { getTourMainScope, isTourTargetVisible } from './tour-target';

const FIELD_SELECTOR =
  'input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select, [role="combobox"], [role="switch"]';
const ids = new WeakMap<HTMLElement, string>();
let sequence = 0;

function labelFor(element: HTMLElement): string {
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const label = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
    if (label) {
      return label;
    }
  }
  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel?.trim()) {
    return ariaLabel.trim();
  }
  if ('labels' in element) {
    const labels = (element as HTMLInputElement).labels;
    const text = Array.from(labels ?? [])
      .map((label) => label.textContent)
      .join(' ')
      .trim();
    if (text) {
      return text;
    }
  }
  // Older forms have visual labels without htmlFor. Accept only an unambiguous field group.
  let parent = element.parentElement;
  for (let depth = 0; parent && depth < 3; depth++, parent = parent.parentElement) {
    const labels = parent.querySelectorAll('label');
    if (labels.length === 1 && parent.querySelectorAll(FIELD_SELECTOR).length === 1) {
      return labels[0].textContent?.trim() ?? '';
    }
  }
  return '';
}

function targetSelector(element: HTMLElement): string {
  let id = ids.get(element);
  if (!id) {
    id = `field-${++sequence}`;
    ids.set(element, id);
  }
  element.dataset.aiTourTarget = id;
  return `[data-ai-tour-target="${id}"]`;
}

function fieldInstruction(element: HTMLElement, label: string): string {
  const type = element.getAttribute('type');
  const required =
    element.hasAttribute('required') || element.getAttribute('aria-required') === 'true';
  let instruction = `Điền ${label} theo thông tin của bạn.`;
  if (type === 'file') {
    instruction = `Chọn tệp cho ${label}. Kiểm tra định dạng và dung lượng được biểu mẫu chấp nhận.`;
  } else if (type === 'password') {
    instruction = `Nhập ${label} trực tiếp vào ô này; không gửi mật khẩu vào cuộc trò chuyện.`;
  } else if (type === 'checkbox' || type === 'radio' || element.getAttribute('role') === 'switch') {
    instruction = `Kiểm tra và chọn trạng thái phù hợp cho ${label}.`;
  } else if (element.matches('select, [role="combobox"]')) {
    instruction = `Mở danh sách ${label} và chọn giá trị phù hợp. Các lựa chọn có thể phụ thuộc trường đã chọn trước đó.`;
  }
  const description = (element.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
    .filter(Boolean)
    .join(' ');
  return `${instruction}${required ? ' Đây là trường bắt buộc.' : ''}${description ? ` ${description.slice(0, 500)}` : ''}`;
}

/** Build instructions from actual rendered controls only; never read input values. */
export function collectFormTourSteps(href: string): AiVisualStep[] {
  const scope = getTourMainScope();
  if (!scope) {
    return [];
  }
  const fields = Array.from(scope.querySelectorAll<HTMLElement>(FIELD_SELECTOR)).filter(
    (el) => isTourTargetVisible(el) && !el.matches(':disabled, [readonly], [aria-disabled="true"]'),
  );
  const steps: AiVisualStep[] = [];
  for (const field of fields) {
    const label = labelFor(field).replace(/\s+/g, ' ').slice(0, 160);
    if (!label) {
      continue;
    }
    steps.push({
      href,
      navigation: 'manual',
      targetArea: 'main',
      selector: targetSelector(field),
      stepNumber: steps.length + 1,
      title: label,
      hotspotLabel: label,
      description: fieldInstruction(field, label),
    });
  }
  if (!steps.length) {
    return [];
  }
  const submit = Array.from(
    scope.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
  ).filter((button) => isTourTargetVisible(button) && !button.disabled);
  if (submit.length === 1) {
    const label = submit[0].textContent?.trim();
    if (label) {
      steps.push({
        href,
        navigation: 'manual',
        targetArea: 'main',
        selector: targetSelector(submit[0]),
        stepNumber: steps.length + 1,
        title: `Kiểm tra trước khi ${label.toLocaleLowerCase('vi')}`,
        hotspotLabel: label,
        description: `Rà soát thông tin và lỗi xác thực rồi tự bấm “${label}” khi sẵn sàng. Sau đó kiểm tra thông báo kết quả; chuyển bước hướng dẫn không có nghĩa thao tác đã thành công. Nếu biểu mẫu mở phần tiếp theo, chọn hướng dẫn biểu mẫu lần nữa.`,
      });
    }
  }
  return steps;
}
