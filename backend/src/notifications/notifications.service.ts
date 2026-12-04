import { Readable } from 'node:stream';

import { Injectable, Logger, OnModuleInit, Optional } from '@nestjs/common';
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
import {
  AuthorizationEngineService,
  type ResourceContext,
} from '../auth/authorization-engine.service';
import { type AuthUserDocument, AuthUserEntity } from '../auth/schemas/auth-user.schema';
import {
  type ProgramEnrollmentDocument,
  ProgramEnrollmentEntity,
} from '../enrollments/schemas/program-enrollment.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import { buildNotificationEmailHtml } from './lib/notification-email-template';
import { NotificationTemplates } from './lib/notification-templates';
import { matchesStudentCohort, normalizeCohortCode } from './lib/student-cohort.util';
import { MailerService } from './mailer.service';
import { type NotificationDocument, NotificationEntity } from './notification.schema';
import type { CreateNotificationInput, NotificationResponse } from './notification.types';
import { NotificationEmailQueueService } from './services/notification-email-queue.service';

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
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollmentModel: Model<ProgramEnrollmentDocument>,
    private readonly mailerService: MailerService,
    private readonly authEngine: AuthorizationEngineService,
    @Optional()
    private readonly emailQueueService?: NotificationEmailQueueService,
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
      .select({ code: 1, entryCohortCode: 1, facultyCode: 1, majorCode: 1, name: 1 })
      .lean()
      .exec();

    if (!program) {
      this.logger.warn(`notifyCycleOpened: program not found for cycle ${cycleId}`);
      return;
    }

    let recipientIds: string[] = [];

    if (cycle.type === 'ADMISSION' || cycle.type === 'SUPPLEMENTARY_RECRUITMENT') {
      recipientIds = await this.findStudentUserIdsByMajorFaculty(
        program.facultyCode,
        program.majorCode,
        program.entryCohortCode,
      );
    } else {
      recipientIds = await this.findStudentUserIdsByProgramEnrollment(cycle.programId);
    }

    if (recipientIds.length === 0) {
      return;
    }

    const deadlineStr = cycle.applicationEndAt
      ? new Date(cycle.applicationEndAt).toLocaleDateString('vi-VN', {
          day: '2-digit',
          month: '2-digit',
          timeZone: 'Asia/Ho_Chi_Minh',
          year: 'numeric',
        })
      : undefined;
    const cohortLabel = normalizeCohortCode(program.entryCohortCode) ?? undefined;
    const template = NotificationTemplates.cycleOpened(cycle.name, program.name);

    const promises = recipientIds.map(async (userId) => {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            ...(cohortLabel ? { cohort: cohortLabel } : {}),
            cycleId: cycle._id,
            cycleName: cycle.name,
            ...(deadlineStr ? { deadline: deadlineStr } : {}),
            facultyCode: program.facultyCode,
            majorCode: program.majorCode,
            programName: program.name,
          },
          message: template.message,
          recipientUserId: userId,
          title: template.title,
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
      .select({ facultyCode: 1, majorCode: 1, name: 1, code: 1 })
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
          message: NotificationTemplates.applicationSubmitted(cycle.name).message,
          recipientUserId: userId,
          title: NotificationTemplates.applicationSubmitted(cycle.name).title,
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

  /**
   * Chống thông báo trùng theo (type, application, revision, recipient).
   * Request nộp lặp không được tạo revision/thông báo trùng.
   */
  private async hasSubmissionNotification(
    type: 'APPLICATION_SUBMITTED' | 'APPLICATION_RESUBMITTED',
    recipientUserId: string,
    applicationId: string,
    submissionRevision?: number,
  ): Promise<boolean> {
    const filter: Record<string, unknown> = {
      recipientUserId,
      type,
      'data.applicationId': applicationId,
    };
    if (submissionRevision !== undefined) {
      filter['data.submissionRevision'] = submissionRevision;
    }
    const existing = await this.notificationModel.findOne(filter).select({ _id: 1 }).lean().exec();
    return Boolean(existing);
  }

  /**
   * Thông báo nộp lại: phân biệt với nộp mới, nội dung "Sinh viên đã cập nhật
   * hồ sơ" kèm applicationId + submissionRevision, không chứa minh chứng nhạy
   * cảm. Gửi sau commit; kênh revision trên màn hình duyệt mới là cơ chế bảo
   * đảm nhận biết, không phụ thuộc gửi notification thành công.
   */
  async notifyApplicationResubmitted(
    applicationId: string,
    submissionRevision: number,
  ): Promise<void> {
    const app = await this.applicationModel.findById(applicationId).lean().exec();
    if (!app) {
      return;
    }

    const cycle = await this.cycleModel.findById(app.evaluationCycleId).lean().exec();
    if (!cycle) {
      this.logger.warn(
        `notifyApplicationResubmitted: cycle not found for application ${applicationId}`,
      );
      return;
    }

    const program = await this.programModel
      .findById(cycle.programId)
      .select({ facultyCode: 1, majorCode: 1, name: 1, code: 1 })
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
        if (
          await this.hasSubmissionNotification(
            'APPLICATION_RESUBMITTED',
            userId,
            app._id,
            submissionRevision,
          )
        ) {
          return;
        }
        await this.createNotification({
          channel: 'BOTH',
          data: {
            applicationId: app._id,
            cycleId: cycle._id,
            cycleName: cycle.name,
            programName: program.name,
            studentId: app.studentId,
            submissionRevision,
          },
          message: NotificationTemplates.applicationResubmitted(cycle.name, submissionRevision)
            .message,
          recipientUserId: userId,
          title: NotificationTemplates.applicationResubmitted(cycle.name, submissionRevision).title,
          type: 'APPLICATION_RESUBMITTED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send application-resubmitted notification to coordinator ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    });

    await Promise.all(promises);
  }

  async notifyApplicationApproved(
    applicationId: string,
    score: number,
    options?: { sendEmail?: boolean },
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
    const scoreLabel =
      cycle?.type === 'PROMOTION' || cycle?.type === 'COMPLETION'
        ? 'Điểm xét duyệt'
        : 'Điểm xét tuyển';

    try {
      await this.createNotification({
        channel: options?.sendEmail ? 'BOTH' : 'IN_APP',
        data: {
          applicationId: app._id,
          cycleId: app.evaluationCycleId,
          cycleName: cycle?.name,
          programName,
          score,
        },
        message: NotificationTemplates.applicationApproved(cycle?.name || '', scoreLabel, score)
          .message,
        recipientUserId: studentUser._id.toString(),
        title: NotificationTemplates.applicationApproved(cycle?.name || '', scoreLabel, score)
          .title,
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
    items: Array<{ criterionCode?: string; criterionName: string; comment?: string | null }>,
    options?: { sendEmail?: boolean },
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

    const preview = items.map((i) => i.criterionName).join(', ');
    const template = NotificationTemplates.applicationNeedsSupplement(cycle?.name || '', preview);

    try {
      await this.createNotification({
        channel: options?.sendEmail ? 'BOTH' : 'IN_APP',
        data: {
          applicationId: app._id,
          cycleId: app.evaluationCycleId,
          programName,
          supplementDetails: items.map((item) => ({
            comment: item.comment ?? null,
            criterionCode: item.criterionCode ?? null,
            criterionName: item.criterionName,
          })),
          supplementItems: items.map((item) => item.criterionName),
        },
        message: template.message,
        recipientUserId: studentUser._id.toString(),
        title: template.title,
        type: 'APPLICATION_NEEDS_SUPPLEMENT',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send supplement notification to student ${studentUser._id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async notifyApplicationRejected(
    applicationId: string,
    reason?: string | null,
    options?: { sendEmail?: boolean },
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
    const template = NotificationTemplates.applicationRejected(
      cycle?.name || '',
      reason,
      cycle?.type,
    );

    try {
      await this.createNotification({
        channel: options?.sendEmail ? 'BOTH' : 'IN_APP',
        data: {
          applicationId: app._id,
          cycleId: app.evaluationCycleId,
          cycleName: cycle?.name,
          programName,
          reason,
        },
        message: template.message,
        recipientUserId: studentUser._id.toString(),
        title: template.title,
        type: 'APPLICATION_REJECTED',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send application-rejected notification to student ${studentUser._id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async notifyCycleClosedOutcomes(
    cycleId: string,
    rejectedApplications: Array<{
      applicationId: string;
      reason?: string | null;
      studentId: string;
    }>,
  ): Promise<void> {
    if (!rejectedApplications.length) {
      return;
    }
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const programName = await this.getProgramName(cycle.programId);
    const rawStudentIds = Array.from(
      new Set(rejectedApplications.map((item) => item.studentId).filter(Boolean)),
    );
    const users = rawStudentIds.length
      ? await this.authUserModel
          .find({
            $or: [{ _id: { $in: rawStudentIds } }, { institutionalCode: { $in: rawStudentIds } }],
          })
          .select({ _id: 1, institutionalCode: 1 })
          .lean()
          .exec()
      : [];
    const userIdMap = new Map<string, string>();
    for (const u of users) {
      const idStr = String(u._id);
      userIdMap.set(idStr, idStr);
      if (u.institutionalCode) {
        userIdMap.set(u.institutionalCode, idStr);
      }
    }

    await Promise.allSettled(
      rejectedApplications.map((item) => {
        const recipientUserId = userIdMap.get(String(item.studentId)) ?? String(item.studentId);
        const template = NotificationTemplates.applicationRejected(
          cycle.name || '',
          item.reason,
          cycle.type,
        );
        return this.createNotification({
          channel: 'IN_APP',
          data: {
            applicationId: item.applicationId,
            cycleId,
            cycleName: cycle.name,
            programName,
            reason: item.reason ?? undefined,
          },
          message: template.message,
          recipientUserId,
          title: template.title,
          type: 'APPLICATION_REJECTED',
        });
      }),
    );
  }

  async notifyStudentAddedToClass(input: {
    adminReason?: string;
    classCode?: string | null;
    classId: string;
    className: string;
    programId: string;
    programName: string;
    studentId: string;
  }): Promise<void> {
    const studentUser = await this.findStudentUserByStudentId(input.studentId);
    if (!studentUser) {
      return;
    }

    const classLabel = input.classCode
      ? `${input.className} (${input.classCode})`
      : input.className;
    const template = NotificationTemplates.studentAddedToClass(
      classLabel,
      input.programName,
      input.adminReason,
    );

    try {
      await this.createNotification({
        channel: 'BOTH',
        data: {
          classCode: input.classCode ?? undefined,
          classId: input.classId,
          className: input.className,
          programId: input.programId,
          programName: input.programName,
          reason: input.adminReason,
        },
        message: template.message,
        recipientUserId: studentUser._id.toString(),
        title: template.title,
        type: 'STUDENT_ADDED_TO_CLASS',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send student-added-to-class notification to student ${studentUser._id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async notifyStudentRemovedFromClass(input: {
    adminReason?: string;
    classCode?: string | null;
    classId: string;
    className: string;
    programId: string;
    programName: string;
    studentId: string;
  }): Promise<void> {
    const studentUser = await this.findStudentUserByStudentId(input.studentId);
    if (!studentUser) {
      return;
    }

    const template = NotificationTemplates.studentRemovedFromClass(
      input.className,
      input.adminReason,
    );

    try {
      await this.createNotification({
        channel: 'BOTH',
        data: {
          classCode: input.classCode ?? undefined,
          classId: input.classId,
          className: input.className,
          programId: input.programId,
          programName: input.programName,
          reason: input.adminReason,
        },
        message: template.message,
        recipientUserId: studentUser._id.toString(),
        title: template.title,
        type: 'STUDENT_REMOVED_FROM_CLASS',
      });
    } catch (error) {
      this.logger.error(
        `Failed to send student-removed-from-class notification to student ${studentUser._id}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async notifyProposalSubmitted(
    cycleId: string,
    submitterName?: string,
    notes?: string | null,
  ): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    const recipientUserIds = await this.findAcademicAffairsUserIds();
    for (const userId of recipientUserIds) {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            programId: cycle.programId,
            programName: program?.name,
            notes,
          },
          message: NotificationTemplates.cycleProposalSubmitted(
            cycle.name,
            program?.name,
            submitterName,
          ).message,
          recipientUserId: userId,
          title: NotificationTemplates.cycleProposalSubmitted(
            cycle.name,
            program?.name,
            submitterName,
          ).title,
          type: 'CYCLE_PROPOSAL_SUBMITTED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send proposal submitted notification to user ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async notifyProposalForwarded(
    cycleId: string,
    forwarderName?: string,
    notes?: string | null,
  ): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    const recipientUserIds = await this.findSchoolLeadershipUserIds();
    for (const userId of recipientUserIds) {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            programId: cycle.programId,
            programName: program?.name,
            notes,
          },
          message: NotificationTemplates.cycleProposalForwarded(cycle.name, program?.name).message,
          recipientUserId: userId,
          title: NotificationTemplates.cycleProposalForwarded(cycle.name, program?.name).title,
          type: 'CYCLE_PROPOSAL_FORWARDED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send proposal forwarded notification to user ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async notifyProposalApprovedByRector(
    cycleId: string,
    decisionNo: string,
    notes?: string | null,
  ): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      return;
    }
    const reviewerUserIds = await this.findCoordinatorUserIds(cycle as any, program as any);
    for (const userId of reviewerUserIds) {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            programId: cycle.programId,
            programName: program.name,
            decisionNo,
            notes,
          },
          message: NotificationTemplates.cycleProposalApprovedByRector(cycle.name, decisionNo)
            .message,
          recipientUserId: userId,
          title: NotificationTemplates.cycleProposalApprovedByRector(cycle.name, decisionNo).title,
          type: 'CYCLE_PROPOSAL_APPROVED_BY_RECTOR',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send proposal approved notification to reviewer ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async notifyProposalRejected(
    cycleId: string,
    rejectorName?: string,
    notes?: string | null,
  ): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      return;
    }
    const reviewerUserIds = await this.findCoordinatorUserIds(cycle as any, program as any);
    for (const userId of reviewerUserIds) {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            programId: cycle.programId,
            programName: program.name,
            notes,
          },
          message: NotificationTemplates.cycleProposalRejected(cycle.name, notes).message,
          recipientUserId: userId,
          title: NotificationTemplates.cycleProposalRejected(cycle.name, notes).title,
          type: 'CYCLE_PROPOSAL_REJECTED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send proposal rejected notification to reviewer ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async notifyProposalDecidedByRectorToAcademicAffairs(
    cycleId: string,
    rectorDecision: 'APPROVED' | 'REJECTED',
    decisionNo?: string,
    notes?: string | null,
  ): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    const recipientUserIds = await this.findAcademicAffairsUserIds();
    const template = NotificationTemplates.cycleProposalDecidedByRectorToAcademicAffairs(
      cycle.name,
      rectorDecision,
      decisionNo,
    );
    for (const userId of recipientUserIds) {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            decisionNo,
            notes,
            programId: cycle.programId,
            programName: program?.name,
            rectorDecision,
          },
          message: template.message,
          recipientUserId: userId,
          title: template.title,
          type: 'CYCLE_PROPOSAL_DECIDED_BY_RECTOR',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send proposal decided notification to academic affairs user ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async notifyProposalResultReturnedToCoordinator(
    cycleId: string,
    decision: 'APPROVED' | 'REJECTED',
    returnNotes?: string | null,
    decisionNo?: string,
  ): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const program = await this.programModel.findById(cycle.programId).lean().exec();
    if (!program) {
      return;
    }
    const reviewerUserIds = await this.findCoordinatorUserIds(cycle as any, program as any);
    const template = NotificationTemplates.cycleProposalResultReturned(
      cycle.name,
      decision,
      decisionNo,
      returnNotes,
    );
    for (const userId of reviewerUserIds) {
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            decision,
            decisionNo,
            notes: returnNotes,
            programId: cycle.programId,
            programName: program.name,
          },
          message: template.message,
          recipientUserId: userId,
          title: template.title,
          type: 'CYCLE_PROPOSAL_RESULT_RETURNED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send proposal result returned notification to reviewer ${userId}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  async notifyProposalPublishedToStudents(cycleId: string): Promise<void> {
    const cycle = await this.cycleModel.findById(cycleId).lean().exec();
    if (!cycle) {
      return;
    }
    const proposedIds = (cycle as any).proposal?.proposedCandidateIds ?? [];
    const proposedIdSet = new Set(proposedIds.map(String));

    const applications = await this.applicationModel
      .find({ evaluationCycleId: cycleId })
      .select({ _id: 1, studentId: 1 })
      .lean()
      .exec();

    const programName = (await this.getProgramName(cycle.programId)) ?? 'Kỹ sư Tài năng';
    for (const app of applications) {
      const student = await this.findStudentUserByStudentId(app.studentId);
      if (!student) {
        continue;
      }
      const isAccepted = proposedIdSet.has(app._id.toString());
      try {
        await this.createNotification({
          channel: 'BOTH',
          data: {
            cycleId,
            cycleName: cycle.name,
            applicationId: (app as any)._id,
            programName,
            isAccepted,
          },
          message: NotificationTemplates.cycleProposalPublished(cycle.name, programName, isAccepted)
            .message,
          recipientUserId: student._id.toString(),
          title: NotificationTemplates.cycleProposalPublished(cycle.name, programName, isAccepted)
            .title,
          type: 'CYCLE_PROPOSAL_PUBLISHED',
        });
      } catch (error) {
        this.logger.error(
          `Failed to send published notification to student ${student._id}`,
          error instanceof Error ? error.stack : String(error),
        );
      }
    }
  }

  // ─── Targeting helpers ─────────────────────────────────────────────

  private async findStudentUserIdsByMajorFaculty(
    facultyCode: string,
    majorCode: string,
    entryCohortCode?: string | null,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        facultyCodes: facultyCode,
        majorCodes: majorCode,
        role: 'STUDENT',
        status: { $ne: 'DISABLED' },
      })
      .select({
        _id: 1,
        institutionalCode: 1,
        'studentProfile.className': 1,
        'studentProfile.cohort': 1,
        'studentProfile.studentCode': 1,
      })
      .lean()
      .exec();

    return users
      .filter((u) => matchesStudentCohort(u, entryCohortCode))
      .map((u) => u._id.toString());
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
    const orConditions: Array<Record<string, unknown>> = [
      { institutionalCode: { $in: studentIds } },
    ];
    if (validObjectIds.length > 0) {
      orConditions.unshift({ _id: { $in: validObjectIds } });
    }

    try {
      const users = await this.authUserModel
        .find({
          role: 'STUDENT',
          $or: orConditions,
        })
        .select({ _id: 1 })
        .lean()
        .exec();

      if (users.length > 0) {
        return users.map((u) => u._id.toString());
      }
    } catch {
      // ignore Mongoose CastError and fallback
    }

    if (typeof this.authUserModel.collection?.find === 'function') {
      try {
        const rawUsers = await this.authUserModel.collection
          .find({
            role: 'STUDENT',
            $or: [
              { _id: { $in: studentIds as never[] } },
              { institutionalCode: { $in: studentIds } },
            ],
          })
          .project({ _id: 1 })
          .toArray();

        return rawUsers.map((u) => u._id.toString());
      } catch {
        // Fallback to empty if raw query fails
      }
    }

    return [];
  }

  private async findStudentUserByStudentId(studentId: string): Promise<AuthUserDocument | null> {
    const isObjectId = Types.ObjectId.isValid(studentId);
    try {
      const user = await this.authUserModel
        .findOne({
          $or: [...(isObjectId ? [{ _id: studentId }] : []), { institutionalCode: studentId }],
          role: 'STUDENT',
        })
        .lean()
        .exec();
      if (user) {
        return user;
      }
    } catch {
      // ignore
    }

    if (typeof this.authUserModel.collection?.findOne === 'function') {
      try {
        const raw = await this.authUserModel.collection.findOne({
          $or: [{ _id: studentId as never }, { institutionalCode: studentId }],
          role: 'STUDENT',
        });
        return raw as AuthUserDocument | null;
      } catch {
        // ignore
      }
    }

    return null;
  }

  private async findCoordinatorUserIds(
    cycle: EvaluationCycleDocument,
    program: ProgramDocument,
  ): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: [
            'MAJOR_HEAD',
            'KSTN_PROGRAM_COORDINATOR',
            'FACULTY_ADMINISTRATOR',
            'FACULTY_LEADERSHIP_REPRESENTATIVE',
          ],
        },
        $or: [
          { facultyCodes: program.facultyCode },
          { majorCodes: program.majorCode },
          { programIds: cycle.programId },
        ],
      })
      .lean()
      .exec();

    const allowedUserIds: string[] = [];
    const context: ResourceContext = {
      facultyCode: program.facultyCode,
      majorCode: program.majorCode,
      programCode: program.code,
      programId: cycle.programId?.toString(),
    };

    for (const u of users) {
      if (u.status === 'DISABLED') {
        continue;
      }
      const authUser: AuthUser = {
        id: u._id.toString(),
        institutionalCode: u.institutionalCode ?? '',
        email: u.institutionalEmail ?? '',
        institutionalEmail: u.institutionalEmail ?? '',
        facultyCodes: u.facultyCodes ?? [],
        majorCodes: u.majorCodes ?? [],
        programIds: u.programIds ?? [],
        permissionGrants: u.permissionGrants ?? [],
        permissionRevocations: u.permissionRevocations ?? [],
        roleCodes: u.role ? [u.role] : [],
        role: u.role,
        name: u.name ?? '',
        displayName: u.name ?? '',
        createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : null,
      };

      const hasAccess = await this.authEngine.checkAccess(
        authUser,
        'PROGRAM_CYCLE_APPROVE',
        context,
      );
      if (hasAccess) {
        allowedUserIds.push(authUser.id);
      }
    }

    if (allowedUserIds.length === 0) {
      this.logger.warn(
        `findCoordinatorUserIds: no authorized coordinators found for cycle=${cycle._id}, program=${program.code ?? cycle.programId} (candidates=${users.length})`,
      );
    }

    return [...new Set(allowedUserIds)];
  }

  private async findAcademicAffairsUserIds(): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: ['ACADEMIC_AFFAIRS_REPRESENTATIVE', 'SYSTEM_ADMINISTRATOR'],
        },
      })
      .select({ _id: 1 })
      .lean()
      .exec();

    return [...new Set(users.map((u) => u._id.toString()))];
  }

  private async findSchoolLeadershipUserIds(): Promise<string[]> {
    const users = await this.authUserModel
      .find({
        role: {
          $in: ['SCHOOL_LEADERSHIP', 'SYSTEM_ADMINISTRATOR'],
        },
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

  private async resolveRecipientEmail(userId: string): Promise<string | undefined> {
    let user: { email?: string; institutionalEmail?: string } | null = null;
    try {
      const query = this.authUserModel.findById(userId);
      const selected =
        typeof (query as any)?.select === 'function'
          ? (query as any).select({ email: 1, institutionalEmail: 1 })
          : query;
      user =
        typeof selected?.lean === 'function'
          ? await selected.lean().exec()
          : typeof (query as any)?.lean === 'function'
            ? await (query as any).lean().exec()
            : await query;
    } catch {
      // Fallback below when userId is an institutionalCode instead of an ObjectId
    }

    if (!user && typeof this.authUserModel.findOne === 'function') {
      try {
        const fallbackQuery = this.authUserModel.findOne({ institutionalCode: userId });
        const selected =
          typeof (fallbackQuery as any)?.select === 'function'
            ? (fallbackQuery as any).select({ email: 1, institutionalEmail: 1 })
            : fallbackQuery;
        user =
          typeof selected?.lean === 'function' ? await selected.lean().exec() : await fallbackQuery;
      } catch {
        // Ignore lookup error
      }
    }

    const email = (user?.institutionalEmail ?? user?.email)?.trim();
    return email || undefined;
  }

  private async sendEmailNotification(
    notificationId: string | undefined,
    userId: string,
    input: CreateNotificationInput,
  ): Promise<void> {
    const email = await this.resolveRecipientEmail(userId);
    if (!email) {
      this.logger.warn(
        `Skipping email delivery for notification ${notificationId ?? 'unknown'} (${input.type}): no email found for recipientUserId="${userId}"`,
      );
      if (notificationId && typeof this.notificationModel.updateOne === 'function') {
        await this.notificationModel.updateOne(
          { _id: notificationId },
          { $set: { deliveryStatus: 'FAILED' } },
        );
      }
      return;
    }

    const html = this.buildEmailHtml(input);
    const subject = input.title;
    const text = input.message;

    if (this.emailQueueService) {
      await this.emailQueueService.enqueue({
        html,
        notificationId,
        subject,
        text,
        to: email,
      });
      return;
    }

    try {
      await this.mailerService.sendMail({
        html,
        subject,
        text,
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
    return buildNotificationEmailHtml(input);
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

  async deleteNotification(user: AuthUser, notificationId: string): Promise<void> {
    await this.notificationModel.deleteOne({
      _id: notificationId,
      recipientUserId: user.id,
    });
  }

  async deleteAllNotifications(user: AuthUser): Promise<void> {
    await this.notificationModel.deleteMany({
      recipientUserId: user.id,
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
