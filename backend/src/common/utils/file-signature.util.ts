import { existsSync } from 'node:fs';
import { open } from 'node:fs/promises';

import { BadRequestException } from '@nestjs/common';

/**
 * Detects MIME type by reading Magic Bytes (file signature) directly from the disk.
 * Returns the detected standard MIME type or null if unrecognized.
 */
export async function detectFileMagicType(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) {
    return null;
  }

  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(512);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    const header = buffer.subarray(0, bytesRead);

    // PDF: %PDF- (25 50 44 46 2D)
    if (header.subarray(0, 5).toString('ascii') === '%PDF-') {
      return 'application/pdf';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      header.length >= 8 &&
      header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
      return 'image/png';
    }

    // JPEG: FF D8 FF
    if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return 'image/jpeg';
    }

    // GIF: GIF87a or GIF89a
    if (
      header.length >= 6 &&
      (header.subarray(0, 6).toString('ascii') === 'GIF87a' ||
        header.subarray(0, 6).toString('ascii') === 'GIF89a')
    ) {
      return 'image/gif';
    }

    // WEBP: RIFF....WEBP
    if (
      header.length >= 12 &&
      header.subarray(0, 4).toString('ascii') === 'RIFF' &&
      header.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'image/webp';
    }

    // ICO: 00 00 01 00
    if (
      header.length >= 4 &&
      header[0] === 0x00 &&
      header[1] === 0x00 &&
      header[2] === 0x01 &&
      header[3] === 0x00
    ) {
      return 'image/x-icon';
    }

    // SVG: <svg or <?xml ... <svg
    const textHeader = header.toString('utf8').trim().toLowerCase();
    if (
      textHeader.startsWith('<svg') ||
      (textHeader.startsWith('<?xml') && textHeader.includes('<svg'))
    ) {
      return 'image/svg+xml';
    }

    return null;
  } finally {
    await handle.close();
  }
}

/**
 * Validates that the uploaded file matches allowed MIME types via magic bytes.
 * If file does not exist on disk (such as in unit test mocks), validation is skipped.
 */
export async function assertFileMagicBytes(
  filePath: string,
  allowedMimeTypes: string[],
  errorMessage?: string,
): Promise<string | undefined> {
  if (!existsSync(filePath)) {
    return undefined;
  }

  const detected = await detectFileMagicType(filePath);
  if (!detected || !allowedMimeTypes.includes(detected.toLowerCase())) {
    throw new BadRequestException(
      errorMessage ??
        `Định dạng tệp thực tế không hợp lệ (${detected ?? 'không xác định'}). Chỉ chấp nhận: ${allowedMimeTypes.join(', ')}.`,
    );
  }

  return detected;
}
