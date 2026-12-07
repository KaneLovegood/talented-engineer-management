const SYSTEM_ADMIN_TITLES = new Set([
  'he thong',
  'quan tri he thong',
  'admin',
  'administrator',
  'system admin',
  'super admin',
]);

const ROLE_NAME_PREFIXES = [
  'quan tri',
  'ban giam hieu',
  'ban lanh dao',
  'chu nhiem',
  'dai dien',
  'nguoi phu trach',
  'dieu phoi',
  'giao vu',
  'lanh dao',
  'truong khoa',
  'pho truong khoa',
  'truong nganh',
  'truong bo mon',
  'truong phong',
  'pho phong',
  'hieu truong',
  'pho hieu truong',
  'giang vien',
  'can bo',
  'chuyen vien',
  'sinh vien',
  'phong ',
  'khoa ',
  'bo mon ',
];

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

export type TimeOfDayPeriod = 'morning' | 'afternoon' | 'evening';

export function getTimePeriod(date: Date): TimeOfDayPeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return 'morning';
  }
  if (hour >= 12 && hour < 18) {
    return 'afternoon';
  }
  return 'evening';
}

export function getTimeGreeting(date: Date): string {
  const period = getTimePeriod(date);
  if (period === 'morning') {
    return 'Chào buổi sáng';
  }
  if (period === 'afternoon') {
    return 'Chào buổi chiều';
  }
  return 'Chào buổi tối';
}

export function formatGreetingName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  if (!trimmed) {
    return 'bạn';
  }
  const normalized = normalizeSearchText(trimmed);
  if (SYSTEM_ADMIN_TITLES.has(normalized)) {
    return 'Quản trị viên';
  }
  if (ROLE_NAME_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return trimmed;
  }
  const parts = trimmed.split(/\s+/);
  return parts.length >= 2 ? parts.slice(-2).join(' ') : parts[0];
}

export function formatVietnameseDate(date: Date): string {
  const dayNames = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const dayLabel = dayNames[date.getDay()] ?? '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dayLabel}, ${dd}/${mm}/${yyyy}`;
}

export function formatClockTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${min}`;
}
