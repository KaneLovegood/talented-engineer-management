import type { AiImageAttachmentInput } from './types';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_RAW_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 1280;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không được trình duyệt hỗ trợ.'));
    img.src = src;
  });
}

/**
 * Validates and compresses an image file on the client before sending to Vision LLMs.
 * Keeps receipts, transcripts, and certificates crisp while staying well below payload limits.
 */
export async function prepareAiImageAttachment(file: File): Promise<AiImageAttachmentInput> {
  const mime = (file.type || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    throw new Error('Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WEBP.');
  }
  if (file.size > MAX_RAW_BYTES) {
    throw new Error('Ảnh vượt quá giới hạn 8MB. Vui lòng chọn ảnh nhẹ hơn.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (!rawDataUrl) {
    throw new Error('Không đọc được dữ liệu ảnh.');
  }

  const img = await loadImage(rawDataUrl);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime,
      name: (file.name || 'anh-minh-chung.jpg').slice(0, 120),
    };
  }

  // Fill white background so transparent PNGs remain legible when exported as JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const outputMime = 'image/jpeg';
  const compressed = canvas.toDataURL(outputMime, 0.82);

  return {
    dataUrl: compressed,
    mimeType: outputMime,
    name: (file.name || 'anh-minh-chung.jpg').slice(0, 120),
  };
}
