import { once } from 'node:events';

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, type ChannelModel, type ConfirmChannel, type ConsumeMessage } from 'amqplib';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

import {
  CompleteExtractionJobDto,
  FailExtractionJobDto,
} from '../../extraction/dto/extraction-job.dto';
import { ExtractionJobsService } from '../../extraction/extraction-jobs.service';
import { LeaseLostError } from '../../extraction/extraction.types';
import type { ExtractionDispatchGateway } from './ai-achievement-intake.service';

export const ACHIEVEMENT_EXCHANGE = 'achievement.exchange';
export const EXTRACTION_REQUEST_QUEUE = 'ai.extraction.request';
export const EXTRACTION_RESULT_QUEUE = 'ai.extraction.result';
export const EXTRACTION_DEAD_LETTER_QUEUE = 'ai.extraction.dlq';
export const EXTRACTION_REQUEST_ROUTING_KEY = 'achievement.ai.extract.requested';
export const EXTRACTION_COMPLETED_ROUTING_KEY = 'achievement.ai.extract.completed';
export const EXTRACTION_FAILED_ROUTING_KEY = 'achievement.ai.extract.failed';
export const EXTRACTION_DEAD_LETTER_ROUTING_KEY = 'achievement.ai.extract.dead-letter';

type ExtractionResultMessage =
  | { jobId: string; kind: 'COMPLETE'; payload: Record<string, unknown> }
  | { jobId: string; kind: 'FAIL'; payload: Record<string, unknown> };

@Injectable()
export class RabbitMqExtractionDispatcher
  implements ExtractionDispatchGateway, OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(RabbitMqExtractionDispatcher.name);
  private readonly rabbitMqUrl: string | null;
  private connection: ChannelModel | null = null;
  private channel: ConfirmChannel | null = null;
  private connecting: Promise<void> | null = null;

  constructor(
    config: ConfigService,
    private readonly extractionJobs: ExtractionJobsService,
  ) {
    this.rabbitMqUrl = config.get<string>('RABBITMQ_URL')?.trim() || null;
  }

  async onModuleInit(): Promise<void> {
    if (!this.rabbitMqUrl) {
      this.logger.log('RABBITMQ_URL is not configured; extraction uses HTTP polling fallback.');
      return;
    }
    await this.ensureConnected().catch((error: unknown) => {
      this.logger.warn(
        `RabbitMQ is unavailable; polling fallback remains active: ${this.safeError(error)}`,
      );
    });
  }

  async onModuleDestroy(): Promise<void> {
    const channel = this.channel;
    const connection = this.connection;
    this.channel = null;
    this.connection = null;
    await channel?.close().catch(() => undefined);
    await connection?.close().catch(() => undefined);
  }

  async dispatch(jobIds: string[]): Promise<void> {
    if (!this.rabbitMqUrl || jobIds.length === 0) {
      return;
    }
    try {
      await this.ensureConnected();
      const channel = this.channel!;
      for (const jobId of jobIds) {
        const writable = channel.publish(
          ACHIEVEMENT_EXCHANGE,
          EXTRACTION_REQUEST_ROUTING_KEY,
          Buffer.from(
            JSON.stringify({
              jobId,
              requestedAt: new Date().toISOString(),
              version: 1,
            }),
          ),
          {
            contentType: 'application/json',
            mandatory: true,
            messageId: jobId,
            persistent: true,
            timestamp: Date.now(),
            type: 'achievement.extraction.requested',
          },
        );
        if (!writable) {
          await once(channel, 'drain');
        }
      }
      await channel.waitForConfirms();
    } catch (error) {
      this.logger.warn(
        `Could not publish extraction request; queued MongoDB jobs remain available to polling workers: ${this.safeError(error)}`,
      );
      await this.resetConnection();
    }
  }

  private async ensureConnected(): Promise<void> {
    if (this.channel) {
      return;
    }
    if (this.connecting) {
      return this.connecting;
    }
    this.connecting = this.connectAndConfigure().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
  }

  private async connectAndConfigure(): Promise<void> {
    const connection = await connect(this.rabbitMqUrl!);
    const channel = await connection.createConfirmChannel();
    connection.on('close', () => {
      this.connection = null;
      this.channel = null;
    });
    connection.on('error', (error) =>
      this.logger.warn(`RabbitMQ connection error: ${this.safeError(error)}`),
    );
    channel.on('return', (message) =>
      this.logger.warn(
        `RabbitMQ returned unroutable message ${message.properties.messageId ?? ''}`,
      ),
    );

    await channel.assertExchange(ACHIEVEMENT_EXCHANGE, 'topic', { durable: true });
    await channel.assertQueue(EXTRACTION_DEAD_LETTER_QUEUE, { durable: true });
    await channel.bindQueue(
      EXTRACTION_DEAD_LETTER_QUEUE,
      ACHIEVEMENT_EXCHANGE,
      EXTRACTION_DEAD_LETTER_ROUTING_KEY,
    );
    const queueOptions = {
      arguments: {
        'x-dead-letter-exchange': ACHIEVEMENT_EXCHANGE,
        'x-dead-letter-routing-key': EXTRACTION_DEAD_LETTER_ROUTING_KEY,
      },
      durable: true,
    };
    await channel.assertQueue(EXTRACTION_REQUEST_QUEUE, queueOptions);
    await channel.assertQueue(EXTRACTION_RESULT_QUEUE, queueOptions);
    await channel.bindQueue(
      EXTRACTION_REQUEST_QUEUE,
      ACHIEVEMENT_EXCHANGE,
      EXTRACTION_REQUEST_ROUTING_KEY,
    );
    await channel.bindQueue(
      EXTRACTION_RESULT_QUEUE,
      ACHIEVEMENT_EXCHANGE,
      EXTRACTION_COMPLETED_ROUTING_KEY,
    );
    await channel.bindQueue(
      EXTRACTION_RESULT_QUEUE,
      ACHIEVEMENT_EXCHANGE,
      EXTRACTION_FAILED_ROUTING_KEY,
    );
    await channel.prefetch(8);
    await channel.consume(
      EXTRACTION_RESULT_QUEUE,
      (message) => message && void this.handleResultMessage(message, channel),
      { noAck: false },
    );
    this.connection = connection;
    this.channel = channel;
    this.logger.log('RabbitMQ extraction request/result transport is ready.');
  }

  private async handleResultMessage(
    message: ConsumeMessage,
    channel: ConfirmChannel,
  ): Promise<void> {
    try {
      const result = this.parseResultMessage(message);
      if (!result) {
        channel.reject(message, false);
        return;
      }
      if (result.kind === 'COMPLETE') {
        const dto = plainToInstance(CompleteExtractionJobDto, result.payload);
        if (!(await this.isValid(dto))) {
          channel.reject(message, false);
          return;
        }
        await this.extractionJobs.complete(result.jobId, dto);
      } else {
        const dto = plainToInstance(FailExtractionJobDto, result.payload);
        if (!(await this.isValid(dto))) {
          channel.reject(message, false);
          return;
        }
        await this.extractionJobs.fail(result.jobId, dto);
      }
      channel.ack(message);
    } catch (error) {
      if (error instanceof LeaseLostError) {
        this.logger.warn('Ignoring a duplicate or stale extraction result.');
        channel.ack(message);
        return;
      }
      this.logger.error(`Extraction result consumer failed: ${this.safeError(error)}`);
      channel.reject(message, false);
    }
  }

  private parseResultMessage(message: ConsumeMessage): ExtractionResultMessage | null {
    try {
      const value = JSON.parse(message.content.toString('utf8')) as Record<string, unknown>;
      if (
        typeof value.jobId !== 'string' ||
        (value.kind !== 'COMPLETE' && value.kind !== 'FAIL') ||
        !value.payload ||
        typeof value.payload !== 'object' ||
        Array.isArray(value.payload)
      ) {
        return null;
      }
      return value as ExtractionResultMessage;
    } catch {
      return null;
    }
  }

  private async isValid(value: object): Promise<boolean> {
    return (
      (
        await validate(value, {
          forbidNonWhitelisted: true,
          forbidUnknownValues: true,
          whitelist: true,
        })
      ).length === 0
    );
  }

  private async resetConnection(): Promise<void> {
    const channel = this.channel;
    const connection = this.connection;
    this.channel = null;
    this.connection = null;
    await channel?.close().catch(() => undefined);
    await connection?.close().catch(() => undefined);
  }

  private safeError(error: unknown): string {
    return error instanceof Error ? error.message : 'unknown error';
  }
}
