/**
 * Kiểm tra tệp minh chứng theo đúng cấu hình GV đặt ở từng câu hỏi file
 * (`validation.maxFiles / maxFileSizeMb / allowedFileTypes`).
 * Chung bảng mã loại với `QuestionFileInput` (pdf, image, document,
 * spreadsheet, presentation, video, audio, drawing).
 */

const fileExtension = (file: File): string => {
  const name = file.name ?? '';
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot + 1).toLowerCase() : '';
};

const CATEGORY_MATCHERS: Record<string, (file: File) => boolean> = {
  pdf: (file) => fileExtension(file) === 'pdf' || file.type === 'application/pdf',
  image: (file) =>
    file.type.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'].includes(fileExtension(file)),
  document: (file) =>
    ['doc', 'docx', 'txt', 'rtf', 'odt'].includes(fileExtension(file)) ||
    file.type.includes('word') ||
    file.type === 'text/plain',
  spreadsheet: (file) =>
    ['xls', 'xlsx', 'csv', 'ods'].includes(fileExtension(file)) ||
    file.type.includes('spreadsheet') ||
    file.type.includes('excel') ||
    file.type === 'text/csv',
  presentation: (file) =>
    ['ppt', 'pptx', 'odp'].includes(fileExtension(file)) || file.type.includes('presentation'),
  video: (file) => file.type.startsWith('video/'),
  audio: (file) => file.type.startsWith('audio/'),
  drawing: (file) =>
    file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'svg'].includes(fileExtension(file)),
};

export function isFileAllowedByTypes(file: File, allowedFileTypes?: string[]): boolean {
  if (!allowedFileTypes || allowedFileTypes.length === 0) {
    return true;
  }
  return allowedFileTypes.some((key) => {
    const normalizedKey = key.trim().toLowerCase().replace(/^\./, '');
    const matcher = CATEGORY_MATCHERS[normalizedKey];
    if (matcher) {
      return matcher(file);
    }
    return fileExtension(file) === normalizedKey || file.type.toLowerCase() === normalizedKey;
  });
}

export interface EvidenceFileConstraints {
  maxSizeMb?: number | null;
  allowedFileTypes?: string[] | null;
}

/** Trả về thông điệp lỗi hoặc null khi tệp hợp lệ. */
export function validateEvidenceFile(
  file: File,
  constraints?: EvidenceFileConstraints,
): string | null {
  const maxMb = constraints?.maxSizeMb ?? null;
  if (maxMb !== null && Number.isFinite(maxMb) && maxMb > 0) {
    if (file.size > maxMb * 1024 * 1024) {
      return `Tệp "${file.name}" vượt quá dung lượng cho phép (${maxMb} MB).`;
    }
  }
  if (!isFileAllowedByTypes(file, constraints?.allowedFileTypes ?? undefined)) {
    return `Tệp "${file.name}" không đúng định dạng cho phép (${(constraints?.allowedFileTypes ?? []).join(', ')}).`;
  }
  return null;
}
