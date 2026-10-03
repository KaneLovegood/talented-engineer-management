import { Readable } from 'node:stream';

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type Model, Types } from 'mongoose';

import {
  type ApplicationDocument,
  ApplicationEntity,
} from '../achievements/schemas/application.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../auth/auth.types';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { type MajorDocument, MajorEntity } from '../programs/schemas/major.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import { MailerService } from './mailer.service';
import { type NotificationDocument, NotificationEntity } from './notification.schema';
import type { CreateNotificationInput, NotificationResponse } from './notification.types';

interface SseClient {
  userId: string;
  stream: Readable;
  closed: boolean;
}

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly clients = new Map<string, Set<SseClient>>();

  constructor(
    @InjectModel(NotificationEntity.name)
    private readonly notificationModel: Model<NotificationDocument>,
    @InjectModel(AuthUserEntity.name)
    private readonly authUserModel: Model<AuthUserDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    @InjectModel(MajorEntity.name)
    private readonly majorModel: Model<MajorDocument>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly mailerService: MailerService,
  ) {}

  onModuleInit() {
    this.logger.log('NotificationsService initialized');
  }

  // ─── SSE streaming ───────────────────────────────────────────────

  subscribe(userId: string): Readable {
    const stream = new Readable({
      read() {},
      objectMode: false,
    });

    const client: SseClient = { userId, stream, closed: false };
    this.addClient(client);

    stream.on('error', () => {
      this.removeClient(client);
    });
    stream.on('close', () => {
      this.removeClient(client);
    });

    return stream;
  }

  sendToUser(userId: string, notification: NotificationResponse): void {
    const userClients = this.clients.get(userId);
    if (!userClients || userClients.size === 0) {
      return;
    }

    const data = `data: ${JSON.stringify(notification)}\n\n`;
    for (const client of userClients) {
      if (!client.closed && !client.stream.destroyed) {
        client.stream.push(data);
      }
    }
  }

  private addClient(client: SseClient): void {
    const set = this.clients.get(client.userId);
    if (set) {
      set.add(client);
    } else {
      this.clients.set(client.userId, new Set([client]));
    }
  }

  private removeClient(client: SseClient): void {
    client.closed = true;
    const set = this.clients.get(client.userId);
    if (set) {
      set.delete(client);
      if (set.size === 0) {
        this.clients.delete(client.userId);
      }
    }
    if (!client.stream.destroyed) {
      client.stream.destroy();
    }
  }

  // ─── Notification creation ─────────────────────────────────────────

  async createNotification(input: CreateNotificationInput): Promise<NotificationDocument> {
    const channel = input.channel ?? 'BOTH';
    const notification = await this.notificationModel.create({
      _id: undefined,
      ...input,
      channel,
    });

    if (channel === 'IN_APP' || channel === 'BOTH') {
      this.sendToUser(input.recipientUserId, this.toResponse(notification));
    }

    if (channel === 'EMAIL' || channel === 'BOTH') {
      await this.sendEmailNotification(notification?._id, input.recipientUserId, input);
    }

    return notification;
  }

  // ─── Trigger methods ───────────────────────────────────────────────

  async notifyCycleOpened(cycleId: string): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }

    const program = await this.programModel
      .findById(cycle.programId)
      .select({ facultyCode: 1, majorCode: 1, name: 1, code: 1 })
      .lean()
      .exec();

    if (!program) {
      this.logger.warn(`notifyCycleOpened: program not found for cycle ${cycleId}`);
      return;
    }

    let recipientIds: string[] = [];

    if (cycle.type === 'ADMISSION') {
      recipientIds = await this.findStudentUserIdsByMajorFaculty(
        program.facultyCode,
        program.majorCode,
      );
    } else {
      recipientIds = await this.findStudentUserIdsByProgramEnrollment(cycle.programId);
    }

    if (recipientIds.length === 0) {
      return;
    }

    const promises = recipientIds.map(async (userId) => {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId: cycle._id,
            cycleName: cycle.name,
            facultyCode: program.facultyCode,
            majorCode: program.majorCode,
            programName: program.name,
          },
          message: `Đợt xét tuyển "${cycle.name}" của ${program.name} đã chính thức mở nhận hồ sơ.`,
          recipientUserId: userId,
          title: 'Đợt xét tuyển mới đã mở',
          type: 'CYCLE_OPENED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send cycle-opened notification to user ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    });

    await Promise.all(promises);
  }

  async notifyApplicationSubmitted(applicationId: string): Promise<void> {
    const app = await this.applicationModel.findById(applicationId).lean().exec();
    if (!app) {
      return;
    }

    const cycle = await this.cycleModel.findById(app.evaluationCycleId).lean().exec();
    if (!cycle) {
      this.logger.warn(
        `notifyApplicationSubmitted: cycle not found for application ${applicationId}`,
      );
      return;
    }

    const program = await this.programModel
      .findById(cycle.programId)
      .select({ facultyCode: 1, majorCode: 1, name: 1 })
      .lean()
      .exec();

    if (!program) {
      return;
    }

    const coordinatorIds = await this.findCoordinatorUserIds(cycle, program);
    if (coordinatorIds.length === 0) {
      return;
    }

    const promises = coordinatorIds.map(async (userId) => {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            applicationId: app._id,
            cycleId: cycle._id,
            cycleName: cycle.name,
            programName: program.name,
            studentId: app.studentId,
          },
          message: `Hồ sơ của sinh viên đã được nộp vào đợt "${cycle.name}".`,
          recipientUserId: userId,
          title: 'Có hồ sơ mới cần thẩm định',
          type: 'APPLICATION_SUBMITTED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send application-submitted notification to coordinator ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    });

    await Promise.all(promises);
  }

  async notifyApplicationApproved(
    applicationId: string,
    score: number,
    result: string,
  ): Promise<void> {
    const app = await this.applicationModel.findById(applicationId).lean().exec();
    if (!app) {
      return;
    }

    const studentUser = await this.findStudentUserByStudentId(app.studentId);
    if (!studentUser) {
      return;
    }

    const cycle = await this.cycleModel.findById(app.evaluationCycleId).lean().exec();
    const programName = cycle ? await this.getProgramName(cycle.programId) : undefined;

    try {
      await this.createNotification({
        channel: 'BOTH',
        data: {
          applicationId: app._id,
          cycleId: app.evaluationCycleId,
          programName,
          result,
          score,
        },
        message: `Hồ sơ của bạn đã được duyệt. Tỷ lệ: ${score.toFixed(2)} điểm.`,
        recipientUserId: studentUser._id.toString(),
        title: 'Hồ sơ đã được duyệt',
        type: 'APPLICATION_APPROVED',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send application-approved notification to student ${studentUser._id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async notifyApplicationNeedsSupplement(
    applicationId: string,
    items: Array<{ criterionName: string; comment?: string | null }>,
  ): Promise<void> {
    const app = await this.applicationModel.findById(applicationId).lean().exec();
    if (!app) {
      return;
    }

    const studentUser = await this.findStudentUserByStudentId(app.studentId);
    if (!studentUser) {
      return;
    }

    const cycle = await this.cycleModel.findById(app.evaluationCycleId).lean().exec();
    const programName = cycle ? await this.getProgramName(cycle.programId) : undefined;

    const detailLines = items.map((item) =>
      item.comment ? `- ${item.criterionName}: ${item.comment}` : `- ${item.criterionName}`,
    );
    const message = [
      `Hồ sơ của bạn cần bổ sung minh chứng cho ${items.length} tiêu chí:`,
      ...detailLines,
      'Vui lòng mở hồ sơ để xem bình luận của giảng viên và nộp lại.',
    ].join('\n');

    try {
      await this.createNotification({
        channel: 'BOTH',
        data: {
          applicationId: app._id,
          cycleId: app.evaluationCycleId,
          programName,
          supplementItems: items.map((item) => item.criterionName),
        },
        message,
        recipientUserId: studentUser._id.toString(),
        title: 'Hồ sơ cần bổ sung minh chứng',
        type: 'APPLICATION_NEEDS_SUPPLEMENT',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send supplement notification to student ${studentUser._id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // ─── Targeting helpers ─────────────────────────────────────────────

  private async findStudentUserIdsByMajorFaculty(
    facultyCode: string,
    majorCode: string,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        facultyCodes: facultyCode,
        majorCodes: majorCode,
        role: 'STUDENT',
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return users.map((u) => u._id.toString());
  }

  private async findStudentUserIdsByProgramEnrollment(programId: string): Promise<string[]> {
    const enrollments = await this.enrollmentModel
      .find({ programId, status: 'ACTIVE' })
      .select({ studentId: 1 })
      .lean()
      .exec();

    if (enrollments.length === 0) {
      return [];
    }

    const studentIds = enrollments.map((e) => e.studentId).filter(Boolean);
    const validObjectIds = studentIds.filter((sid) => Types.ObjectId.isValid(sid));
    const users = await this.authUserModel
      .find({
        role: 'STUDENT',
        $or: [
          ...(validObjectIds.length > 0 ? [{ _id: { $in: validObjectIds } }] : []),
          { institutionalCode: { $in: studentIds } },
        ],
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return users.map((u) => u._id.toString());
  }

  private async findStudentUserByStudentId(studentId: string): Promise<AuthUserDocument | null> {
    const isObjectId = Types.ObjectId.isValid(studentId);
    return this.authUserModel
      .findOne({
        $or: [...(isObjectId ? [{ _id: studentId }] : []), { institutionalCode: studentId }],
        role: 'STUDENT',
      })
      .lean()
      .exec();
  }

  private async findCoordinatorUserIds(
    cycle: EvaluationCycleDocument,
    program: ProgramDocument,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: ['MAJOR_HEAD', 'KSTN_PROGRAM_COORDINATOR', 'FACULTY_ADMINISTRATOR'],
        },
        $or: [
          { facultyCodes: program.facultyCode },
          { majorCodes: program.majorCode },
          { programIds: cycle.programId },
        ],
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return [...new Set(users.map((u) => u._id.toString()))];
  }

  private async getProgramName(programId: string): Promise<string | undefined> {
    const program = await this.programModel.findById(programId).select({ name: 1 }).lean().exec();

    return program?.name;
  }

  // ─── Email dispatch ───────────────────────────────────────────────

  private async sendEmailNotification(
    notificationId: string | undefined,
    userId: string,
    input: CreateNotificationInput,
  ): Promise<void> {
    const query = this.authUserModel.findById(userId);
    const selected =
      typeof (query as any)?.select === 'function'
        ? (query as any).select({ email: 1, institutionalEmail: 1 })
        : query;
    const user =
      typeof selected?.lean === 'function'
        ? await selected.lean().exec()
        : typeof (query as any)?.lean === 'function'
          ? await (query as any).lean().exec()
          : await query;
    const email =
      (user as unknown as { email?: string; institutionalEmail?: string })?.institutionalEmail ??
      (user as unknown as { email?: string; institutionalEmail?: string })?.email;
    if (!email) {
      return;
    }

    try {
      await this.mailerService.sendMail({
        html: this.buildEmailHtml(input),
        subject: input.title,
        text: input.message,
        to: email,
      });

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
        `Email delivery failed for user ${userId}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private buildEmailHtml(input: CreateNotificationInput): string {
    const lines: string[] = [];
    lines.push(`<h2>${input.title}</h2>`);
    lines.push(`<p>${input.message}</p>`);
    if (input.data?.cycleId) {
      lines.push(
        `<p><a href="${process.env.FRONTEND_URL || ''}/dashboard/admission-cycles/${input.data.cycleId}">Xem chi tiết đợt tuyển sinh</a></p>`,
      );
    }
    if (input.data?.applicationId) {
      lines.push(
        `<p><a href="${process.env.FRONTEND_URL || ''}/dashboard/applications">Xem chi tiết hồ sơ</a></p>`,
      );
    }
    lines.push('<hr>');
    lines.push('<small>Thông báo tự động từ Hệ thống Quản lý KSTN - IUH</small>');

    return lines.join('\n');
  }

  // ─── CRUD for frontend ────────────────────────────────────────────

  async listForUser(user: AuthUser): Promise<NotificationResponse[]> {
    const docs = await this.notificationModel
      .find({ recipientUserId: user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();

    return docs.map((doc) => this.toResponse(doc));
  }

  async markRead(user: AuthUser, notificationId: string): Promise<void> {
    await this.notificationModel.updateOne(
      { _id: notificationId, recipientUserId: user.id, read: false },
      { $set: { read: true, readAt: new Date() } },
    );
  }

  async markAllRead(user: AuthUser): Promise<void> {
    await this.notificationModel.updateMany(
      { recipientUserId: user.id, read: false },
      { $set: { read: true, readAt: new Date() } },
    );
  }

  async getUnreadCount(user: AuthUser): Promise<number> {
    return this.notificationModel.countDocuments({
      recipientUserId: user.id,
      read: false,
    });
  }

  // ─── Mapping ───────────────────────────────────────────────────────

  private toResponse(doc: NotificationDocument): NotificationResponse {
    const createdAt = doc?.createdAt
      ? new Date(doc.createdAt).toISOString()
      : new Date().toISOString();
    return {
      createdAt,
      data: doc?.data ?? {},
      id: doc?._id ?? '',
      message: doc?.message ?? '',
      read: Boolean(doc?.read),
      readAt: doc?.readAt ? new Date(doc.readAt).toISOString() : null,
      title: doc?.title ?? '',
      type: doc?.type,
    };
  }
}
