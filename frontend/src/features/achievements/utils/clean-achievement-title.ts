/**
 * Làm sạch tiêu đề thành tích hiển thị trên giao diện:
 * - Loại bỏ phần giá trị số/điểm/tín chỉ lặp lại trong dấu ngoặc đơn ở cuối tiêu đề
 *   (Ví dụ: "Tổng số tính chỉ (38)" -> "Tổng số tính chỉ",
 *           "Điểm rèn luyện trung bình năm 1 (85)" -> "Điểm rèn luyện trung bình năm 1",
 *           "Điểm trung bình học lực (GPA) năm 1 (*) (3.55)" -> "Điểm trung bình học lực (GPA) năm 1 (*)")
 */
export function cleanAchievementTitle(title?: string | null, numericValue?: number | null): string {
  if (!title) {
    return 'Thành tích';
  }
  const cleaned = title.trim();
  if (numericValue !== undefined && numericValue !== null) {
    const numStr = String(numericValue).replace('.', '\\.');
    const exactRegex = new RegExp(`\\s*\\(${numStr}\\)\\s*$`, 'i');
    if (exactRegex.test(cleaned)) {
      return cleaned.replace(exactRegex, '').trim();
    }
  }
  return cleaned.replace(/\s*\(\d+(?:[.,]\d+)?\)\s*$/, '').trim() || cleaned;
}
