export const KNOWN_MAJOR_NAMES: Record<string, string> = {
  AI: 'Trí tuệ Nhân tạo',
  CE: 'Kỹ thuật Máy tính',
  CNTT: 'Công nghệ Thông tin',
  CS: 'Khoa học Máy tính',
  DS: 'Khoa học Dữ liệu',
  HTTT: 'Hệ thống Thông tin',
  IS: 'Hệ thống Thông tin',
  IT: 'Công nghệ Thông tin',
  KHMT: 'Khoa học Máy tính',
  KTMT: 'Kỹ thuật Máy tính',
  KTPM: 'Kỹ thuật Phần mềm',
  SE: 'Kỹ thuật Phần mềm',
};

export function getMajorDisplayName(
  code?: string | null,
  majors?: Array<{ code: string; name: string }>,
): string {
  if (!code) {
    return '';
  }
  const trimmed = code.trim();
  const upper = trimmed.toUpperCase();

  const matched = majors?.find(
    (m) => m.code?.trim().toUpperCase() === upper || m.name?.trim().toUpperCase() === upper,
  );
  if (matched?.name?.trim()) {
    return matched.name.trim();
  }

  if (KNOWN_MAJOR_NAMES[upper]) {
    return KNOWN_MAJOR_NAMES[upper];
  }

  return trimmed;
}
