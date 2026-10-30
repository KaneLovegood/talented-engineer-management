/**
 * Sanitizes and normalizes person full names:
 * 1. Strips script/style and HTML tags
 * 2. Removes disallowed special characters while preserving Vietnamese letters, spaces, hyphens, and apostrophes
 * 3. Normalizes whitespace
 * 4. Converts words to Title Case
 */
export function sanitizeFullName(input: string): string {
  if (!input) {
    return '';
  }

  // 1. Strip script/style blocks and remaining HTML tags
  const noHtml = input.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, '');

  // 2. Strip disallowed characters (keep Vietnamese characters, spaces, hyphens, apostrophes)
  const cleanChars = noHtml.replace(
    /[^a-zA-ZàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ\s'-]/gu,
    ' ',
  );

  // 3. Normalize whitespace
  const normalizedSpaces = cleanChars.trim().replace(/\s+/g, ' ');
  if (!normalizedSpaces) {
    return '';
  }

  // 4. Title Case
  return normalizedSpaces
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}
