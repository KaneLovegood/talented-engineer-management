import { timingSafeEqual } from 'node:crypto';

import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

@Injectable()
export class ExtractionWorkerGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const configured = this.config.get<string>('EXTRACTION_WORKER_SECRET');
    const supplied = context.switchToHttp().getRequest<Request>().header('x-extraction-worker-key');
    if (!configured || !supplied) {
      throw new UnauthorizedException('Worker credentials are missing.');
    }
    const expected = Buffer.from(configured);
    const actual = Buffer.from(supplied);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      throw new UnauthorizedException('Worker credentials are invalid.');
    }
    return true;
  }
}
