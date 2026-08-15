import { UnauthorizedException } from '@nestjs/common';

export const CONCURRENT_REFRESH_CODE = 'AUTH_REFRESH_ALREADY_ROTATED';

export class ConcurrentRefreshException extends UnauthorizedException {
  constructor() {
    super({
      code: CONCURRENT_REFRESH_CODE,
      message: 'The refresh token was already rotated by a concurrent request.',
    });
  }
}
