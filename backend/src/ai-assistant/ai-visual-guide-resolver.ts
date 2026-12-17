import type { AiVisualGuide } from './ai-assistant.types';
import { VISUAL_GUIDES_BY_KEY } from './ai-visual-guides.data';

const VISUAL_GUIDE_TOPIC_MAP: Record<string, string> = {
  achievement: 'student_achievement',
  appearance: 'shared_appearance',
  apply: 'student_apply',
  calendar: 'shared_calendar',
  class: 'student_class',
  contact_staff: 'student_contact_staff',
  departments_staff: 'staff_departments_staff',
  manage_cycle: 'staff_manage_cycle',
  manage_program: 'staff_manage_program',
  notifications: 'shared_notifications',
  profile: 'shared_profile',
  review_application: 'staff_review_application',
  scoring_criteria: 'staff_scoring_criteria',
  supplement: 'student_supplement',
  system_config: 'staff_system_config',
};

export function resolveVisualGuideForEntry(
  topic: string,
  audience: 'STUDENT' | 'STAFF' | 'BOTH',
  entry?: { href: string; label: string; summary?: string; steps?: string[] },
): AiVisualGuide | null {
  const key = VISUAL_GUIDE_TOPIC_MAP[topic];
  const guide = key ? VISUAL_GUIDES_BY_KEY[key] : null;
  if (
    guide &&
    ((key.startsWith('student_') && audience === 'STAFF') ||
      (key.startsWith('staff_') && audience === 'STUDENT'))
  ) {
    return null;
  }
  if (!entry) {
    return guide ?? null;
  }
  // A topic may describe several different pages (templates, roles, faculties...).
  // Resolve by the actual permitted entry, never send all of them to the same tour.
  if (guide && topic !== 'departments_staff' && guide.steps[0]?.href === entry.href) {
    return guide;
  }
  return {
    diagramId: '',
    title: entry.label,
    topic,
    summary: entry.summary ?? `Mở ${entry.label} và chọn mục bạn cần thao tác.`,
    steps: [
      {
        stepNumber: 1,
        title: `Mở ${entry.label}`,
        hotspotLabel: entry.label,
        href: entry.href,
        targetArea: 'main',
        description:
          entry.steps?.join(' ') ||
          `Bạn đang ở trang ${entry.label}. Chọn đúng mục cần xem hoặc chỉnh sửa; các thao tác hiển thị phụ thuộc quyền truy cập và trạng thái dữ liệu.`,
      },
    ],
  };
}
