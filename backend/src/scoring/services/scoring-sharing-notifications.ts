import { Logger } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import { NotificationTemplates } from '../../notifications/lib/notification-templates';
import type { MailerService } from '../../notifications/mailer.service';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { ReviewRuleSetAccessRequestDto } from '../dto/rule-set-access-request.dto';
import type { ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetAccessRequestDocument } from '../schemas/scoring-set-access-request.schema';

const logger = new Logger('ScoringSharingNotifications');

export async function dispatchShareNotifications(
  ruleSet: ScoringRuleSetDocument,
  notifiedCodes: string[],
  sharer: AuthUser,
  notificationsService: NotificationsService,
  authUserModel: Model<AuthUserDocument>,
  customMessage?: string,
): Promise<void> {
  try {
    const recipientUsers = await authUserModel
      .find({
        $or: [
          { institutionalCode: { $in: notifiedCodes } },
          { email: { $in: notifiedCodes } },
          { institutionalEmail: { $in: notifiedCodes } },
          { _id: { $in: notifiedCodes } },
        ],
      })
      .lean()
      .exec();

    const sharerName = sharer.name || sharer.institutionalEmail || sharer.email || 'Người quản lý';
    const ruleSetId = ruleSet._id.toString();

    for (const recipient of recipientUsers) {
      const userCode = recipient.institutionalCode || '';
      let roleLabel = 'chỉnh sửa';
      if (ruleSet.commenterCodes?.includes(userCode)) {
        roleLabel = 'bình luận';
      } else if (ruleSet.viewerCodes?.includes(userCode)) {
        roleLabel = 'xem';
      }

      const template = NotificationTemplates.ruleSetShared(
        ruleSet.name,
        roleLabel,
        sharerName,
        customMessage,
      );

      await notificationsService.createNotification({
        recipientUserId: recipient._id.toString(),
        type: 'RULE_SET_SHARED',
        title: template.title,
        message: template.message,
        data: { actionUrl: `/dashboard/scoring?id=${ruleSetId}`, ruleSetId },
        channel: 'BOTH',
      });
    }
  } catch (err) {
    logger.warn(`Failed to dispatch share notifications: ${err}`);
  }
}

export async function dispatchAccessRequestNotification(
  ruleSet: ScoringRuleSetDocument,
  request: ScoringRuleSetAccessRequestDocument,
  user: AuthUser,
  note: string | undefined,
  notificationsService: NotificationsService,
  authUserModel: Model<AuthUserDocument>,
  mailerService: MailerService,
): Promise<void> {
  const roleLabel = request.requestType === 'EDIT' ? 'chỉnh sửa' : 'bình luận';
  const requesterDesc = `${user.name} (${user.institutionalCode || user.institutionalEmail || user.email})`;
  const template = NotificationTemplates.ruleSetAccessRequested(
    ruleSet.name,
    requesterDesc,
    roleLabel,
  );
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const ruleSetId = ruleSet._id.toString();

  try {
    const owner = await authUserModel.findById(ruleSet.ownerMajorHeadId).lean().exec();
    if (!owner) {
      return;
    }

    const ownerId = (owner._id ?? ruleSet.ownerMajorHeadId).toString();
    const ownerEmail = owner.institutionalEmail || (owner as { email?: string }).email;

    try {
      await notificationsService.createNotification({
        recipientUserId: ownerId,
        type: 'RULE_SET_ACCESS_REQUESTED',
        title: template.title,
        message: template.message,
        data: {
          actionUrl: `/dashboard/scoring?id=${ruleSetId}&modal=share`,
          ruleSetId,
          requestId: request._id ? request._id.toString() : undefined,
        },
        channel: 'IN_APP',
      });
    } catch (notifErr) {
      logger.warn(`Failed to dispatch in-app notification to owner: ${notifErr}`);
    }

    if (ownerEmail) {
      try {
        await mailerService.sendMail({
          to: ownerEmail,
          subject: `[KSTN] Yêu cầu quyền truy cập bộ tiêu chí: ${ruleSet.name}`,
          text: `${template.message}\n${note ? `Lời nhắn: "${note}"\n` : ''}Đường dẫn: ${frontendUrl}/dashboard/scoring?id=${ruleSetId}&modal=share`,
          html: `<p>${template.message}</p>${note ? `<p><strong>Lời nhắn:</strong> <em>${note}</em></p>` : ''}<p><a href="${frontendUrl}/dashboard/scoring?id=${ruleSetId}&modal=share">Xem và duyệt yêu cầu</a></p>`,
        });
      } catch (mailErr) {
        logger.warn(`Failed to send email to owner: ${mailErr}`);
      }
    }
  } catch (err) {
    logger.warn(`Owner lookup failed during access request creation: ${err}`);
  }
}

export async function dispatchAccessReviewNotification(
  ruleSet: ScoringRuleSetDocument,
  request: ScoringRuleSetAccessRequestDocument,
  dto: ReviewRuleSetAccessRequestDto,
  notificationsService: NotificationsService,
  authUserModel: Model<AuthUserDocument>,
  mailerService: MailerService,
): Promise<void> {
  const actionLabel = dto.action === 'APPROVE' ? 'chấp thuận' : 'từ chối';
  const roleLabel = request.requestType === 'EDIT' ? 'chỉnh sửa' : 'bình luận';
  const template = NotificationTemplates.ruleSetAccessReviewed(
    ruleSet.name,
    roleLabel,
    actionLabel,
    dto.note,
  );
  const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:4000').replace(/\/+$/, '');
  const ruleSetId = ruleSet._id.toString();

  let recipientUser: { _id?: unknown; email?: string; institutionalEmail?: string } | null = null;
  try {
    if (request.requesterId) {
      recipientUser = await authUserModel.findById(request.requesterId).lean().exec();
    }
    if (!recipientUser && request.requesterCode) {
      recipientUser = await authUserModel
        .findOne({ institutionalCode: request.requesterCode })
        .lean()
        .exec();
    }
  } catch (err) {
    logger.warn(`Requester lookup failed in reviewAccessRequest: ${err}`);
  }

  const recipientUserId = recipientUser?._id ? String(recipientUser._id) : request.requesterId;
  const recipientEmail =
    recipientUser?.institutionalEmail || recipientUser?.email || request.requesterEmail;

  try {
    await notificationsService.createNotification({
      recipientUserId,
      type: 'RULE_SET_ACCESS_REVIEWED',
      title: template.title,
      message: template.message,
      data: {
        actionUrl: `/dashboard/scoring?id=${ruleSetId}`,
        ruleSetId,
        status: request.status,
      },
      channel: 'IN_APP',
    });
  } catch (notifErr) {
    logger.warn(`Failed to dispatch in-app notification to requester: ${notifErr}`);
  }

  if (recipientEmail) {
    try {
      await mailerService.sendMail({
        to: recipientEmail,
        subject: `[KSTN] Yêu cầu quyền truy cập bộ tiêu chí: ${ruleSet.name}`,
        text: `${template.message}\nĐường dẫn: ${frontendUrl}/dashboard/scoring?id=${ruleSetId}`,
        html: `<p>${template.message}</p><p><a href="${frontendUrl}/dashboard/scoring?id=${ruleSetId}">Mở bộ tiêu chí</a></p>`,
      });
    } catch (mailErr) {
      logger.warn(`Failed to send email to requester: ${mailErr}`);
    }
  }
}
