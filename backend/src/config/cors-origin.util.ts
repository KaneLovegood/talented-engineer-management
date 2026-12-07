import { ForbiddenException } from '@nestjs/common';

export function parseAllowedOrigins(frontendUrl: string): string[] {
  return frontendUrl
    .split(',')
    .map((url) => {
      const trimmed = url.trim();
      if (!trimmed) {
        return '';
      }
      try {
        return new URL(trimmed).origin;
      } catch {
        return trimmed;
      }
    })
    .filter(Boolean);
}

export function createCorsOriginValidator(frontendUrl: string) {
  const allowedOrigins = parseAllowedOrigins(frontendUrl);

  return (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void,
  ): void => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new ForbiddenException('Origin không nằm trong danh sách được phép (CORS).'), false);
    }
  };
}
