import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { type Job, Queue, Worker } from 'bullmq';
import type { Model } from 'mongoose';

import { MailerService } from '../mailer.service';
import { type NotificationDocument, NotificationEntity } from '../notification.schema';

export interface EmailJobData {
  html: string;
  notificationId?: string;
  subject: string;
  text: string;
  to: string;
}

const QUEUE_NAME = 'kstn-email-delivery';
const ENQUEUE_TIMEOUT_MS = 5_000;

@Injectable()
export class NotificationEmailQueueService implements OnModuleDestroy {
  private readonly logger = new Logger(NotificationEmailQueueService.name);
  private queue: Queue<EmailJobData> | null = null;
  private worker: Worker<EmailJobData> | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly mailerService: MailerService,
    @InjectModel(NotificationEntity.name)
    private readonly notificationModel: Model<NotificationDocument>,
  ) {
    this.initializeQueue();
  }

  private parseRedisConnection(): {
    host: string;
    maxRetriesPerRequest: null;
    password?: string;
    port: number;
    tls?: Record<string, never>;
    username?: string;
  } | null {
    const redisUrl = this.configService.get<string>('REDIS_URL') || process.env.REDIS_URL;
    if (!redisUrl) {
      return null;
    }
    try {
      const parsed = new URL(redisUrl);
      return {
        host: parsed.hostname || '127.0.0.1',
        maxRetriesPerRequest: null,
        password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
        port: parsed.port ? Number.parseInt(parsed.port, 10) : 6379,
        tls: parsed.protocol === 'rediss:' ? {} : undefined,
        username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
      };
    } catch {
      return { host: '127.0.0.1', maxRetriesPerRequest: null, port: 6379 };
    }
  }

  private initializeQueue(): void {
    const connection = this.parseRedisConnection();
    if (!connection) {
      this.logger.warn(
        'REDIS_URL not configured. Notification emails will be delivered directly without queueing.',
      );
      return;
    }

    try {
      this.queue = new Queue<EmailJobData>(QUEUE_NAME, {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            delay: 5000,
            type: 'exponential',
          },
          removeOnComplete: 200,
          removeOnFail: 1000,
        },
      });

      this.queue.on('error', (err) => {
        this.logger.error(`Email queue Redis error: ${err.message}`);
      });

      this.worker = new Worker<EmailJobData>(
        QUEUE_NAME,
        async (job: Job<EmailJobData>) => {
          await this.processJob(job);
        },
        {
          concurrency: 1,
          connection,
          limiter: {
            duration: 60000,
            max: 20,
          },
        },
      );

      this.worker.on('error', (err) => {
        this.logger.error(`Email delivery worker Redis error: ${err.message}`);
      });

      this.worker.on('completed', (job) => {
        this.logger.log(`Email delivery job ${job.id} completed for ${job.data?.to}`);
      });

      this.worker.on('failed', (job, err) => {
        this.logger.error(
          `Email delivery job ${job?.id} failed for ${job?.data?.to} (attempt ${job?.attemptsMade}/${job?.opts?.attempts}): ${err.message}`,
        );
      });

      this.logger.log(
        'Notification email queue & worker initialized (rate limit: 20/min, concurrency: 1).',
      );
    } catch (error) {
      this.logger.error(
        `Failed to initialize email delivery queue: ${error instanceof Error ? error.message : String(error)}`,
      );
      this.queue = null;
      this.worker = null;
    }
  }

  private async processJob(job: Job<EmailJobData>): Promise<void> {
    const { html, notificationId, subject, text, to } = job.data;
    try {
      await this.mailerService.sendMail({ html, subject, text, to });
      if (notificationId) {
        await this.notificationModel.updateOne(
          { _id: notificationId },
          { $set: { deliveryStatus: 'SENT' } },
        );
      }
    } catch (error) {
      if (job.attemptsMade + 1 >= (job.opts?.attempts || 3) && notificationId) {
        await this.notificationModel.updateOne(
          { _id: notificationId },
          { $set: { deliveryStatus: 'FAILED' } },
        );
      }
      throw error;
    }
  }

  private async addWithTimeout(data: EmailJobData): Promise<void> {
    if (!this.queue) {
      throw new Error('Queue not initialized');
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.queue.add('send-notification', data),
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`Timed out after ${ENQUEUE_TIMEOUT_MS}ms waiting for Redis queue`));
          }, ENQUEUE_TIMEOUT_MS);
        }),
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  async enqueue(data: EmailJobData): Promise<void> {
    if (!this.queue) {
      await this.sendDirect(data);
      return;
    }

    try {
      await this.addWithTimeout(data);
    } catch (error) {
      this.logger.warn(
        `Failed to add email to queue for ${data.to}, falling back to direct delivery: ${error instanceof Error ? error.message : String(error)}`,
      );
      await this.sendDirect(data);
    }
  }

  private async sendDirect(data: EmailJobData): Promise<void> {
    const { html, notificationId, subject, text, to } = data;
    try {
      await this.mailerService.sendMail({ html, subject, text, to });
      if (notificationId) {
        await this.notificationModel.updateOne(
          { _id: notificationId },
          { $set: { deliveryStatus: 'SENT' } },
        );
      }
    } catch (error) {
      if (notificationId) {
        await this.notificationModel.updateOne(
          { _id: notificationId },
          { $set: { deliveryStatus: 'FAILED' } },
        );
      }
      this.logger.error(
        `Direct email delivery failed for ${to}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
    if (this.queue) {
      await this.queue.close();
    }
  }
}
