import { Controller, Get, Optional } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Connection } from 'mongoose';

import { Public } from './auth/decorators/public.decorator';

@ApiTags('System')
@SkipThrottle()
@Controller()
export class AppController {
  constructor(
    @Optional()
    @InjectConnection()
    private readonly connection?: Connection,
  ) {}

  @Public()
  @Get()
  getHello(): string {
    return 'Hello World!';
  }

  @Public()
  @Get('health')
  getHealth(): {
    status: string;
    uptime: number;
    timestamp: string;
    database?: string;
  } {
    const readyStateMap: Record<number, string> = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };
    const dbStatus = this.connection
      ? (readyStateMap[this.connection.readyState] ?? 'unknown')
      : undefined;

    return {
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      ...(dbStatus ? { database: dbStatus } : {}),
    };
  }
}
