import { BadRequestException, ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import type { Connection, Model } from 'mongoose';

import type { ApplicationDocument } from '../../achievements/schemas/application.schema';
import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser } from '../../auth/auth.types';
import type { NotificationsService } from '../../notifications/notifications.service';
import {
  type DecideCycleProposalDto,
  type ForwardCycleProposalDto,
  RectorDecisionAction,
  type ReturnCycleProposalResultDto,
  type SubmitCycleProposalDto,
} from '../dto/cycle-proposal.dto';
import type { CycleAccess } from './cycle-access';
import type { CycleAudit } from './cycle-audit';
import { mapCycle } from './cycle-mapper';
import type { CycleProposalRead } from './cycle-proposal-read';

function hasProposalApprovePermission(user: AuthUser): boolean {
  return Boolean(
    user.permissions?.includes('PROPOSAL_APPROVE') || user.permissions?.includes('PROGRAM_APPROVE'),
  );
}

function canActAsAcademicAffairsApprover(user: AuthUser): boolean {
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return true;
  }
  if (user.roleCodes.includes('SCHOOL_LEADERSHIP')) {
    return false;
  }
  if (Array.isArray(user.permissions)) {
    return hasProposalApprovePermission(user);
  }
  return user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
}

function canActAsSchoolLeadershipApprover(user: AuthUser): boolean {
  if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
    return true;
  }
  if (!user.roleCodes.includes('SCHOOL_LEADERSHIP')) {
    return false;
  }
  return Array.isArray(user.permissions) ? hasProposalApprovePermission(user) : true;
}

/** Luồng trình/phê duyệt/công bố đề xuất trúng tuyển, tách từ program-cycles.service.ts. */
export class CycleProposalWorkflow {
  private readonly logger = new Logger(CycleProposalWorkflow.name);

  constructor(
    private readonly connection: Connection,
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly applicationModel: Model<ApplicationDocument>,
    private readonly access: CycleAccess,
    private readonly audit: CycleAudit,
    private readonly proposalRead: CycleProposalRead,
    private readonly notificationsService?: NotificationsService,
  ) {}

  async submitCycleProposal(user: AuthUser, cycleId: string, dto: SubmitCycleProposalDto) {
    if (
      !user.roleCodes.includes('SYSTEM_ADMINISTRATOR') &&
      Array.isArray(user.permissions) &&
      !user.permissions.includes('PROPOSAL_CREATE')
    ) {
      throw new ForbiddenException('Bạn không có quyền lập hoặc gửi tờ trình phê duyệt.');
    }
    const cycle = await this.access.requireManagedCycle(user, cycleId);
    if (
      cycle.proposal?.status === 'APPROVED_BY_RECTOR' ||
      cycle.proposal?.publishedAt ||
      cycle.publishedAt
    ) {
      throw new BadRequestException({
        code: 'PROPOSAL_ALREADY_APPROVED',
        message: 'Dự thảo đã được Ban Giám hiệu phê duyệt hoặc đã công bố, không thể nộp lại.',
      });
    }
    let candidateIds = dto.candidateIds;
    if (!candidateIds || candidateIds.length === 0) {
      const classAssignedApps = await this.applicationModel
        .find({ evaluationCycleId: cycleId, status: 'CLASS_ASSIGNED' })
        .select({ _id: 1 })
        .lean()
        .exec();
      if (classAssignedApps.length > 0) {
        candidateIds = classAssignedApps.map((a) => a._id);
      } else {
        const approvedApps = await this.applicationModel
          .find({ evaluationCycleId: cycleId, status: 'APPROVED' })
          .select({ _id: 1 })
          .lean()
          .exec();
        candidateIds = approvedApps.map((a) => a._id);
      }
    } else {
      const validApps = await this.applicationModel
        .find({
          _id: { $in: candidateIds },
          evaluationCycleId: cycleId,
          status: { $in: ['APPROVED', 'CLASS_ASSIGNED'] },
        })
        .select({ _id: 1 })
        .lean()
        .exec();
      const validIdSet = new Set(validApps.map((a) => a._id));
      const invalidIds = candidateIds.filter((id) => !validIdSet.has(id));
      if (invalidIds.length > 0) {
        throw new BadRequestException({
          code: 'INVALID_CANDIDATE_IDS',
          message: `Các mã hồ sơ sau không hợp lệ hoặc không thuộc đợt xét tuyển này: ${invalidIds.join(', ')}`,
        });
      }
    }
    if (candidateIds.length === 0) {
      throw new BadRequestException({
        code: 'PROPOSAL_NO_APPROVED_CANDIDATES',
        message: 'Chưa có sinh viên nào được xếp vào lớp để lập dự thảo danh sách trúng tuyển.',
      });
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          {
            $set: {
              'proposal.status': 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
              'proposal.proposedCandidateIds': candidateIds,
              'proposal.proposedByUserId': user.id,
              'proposal.proposedAt': new Date(),
              'proposal.proposalNotes': dto.notes?.trim() || null,
            },
          },
          { returnDocument: 'after', session },
        );
        await this.audit.createAudit(
          user,
          'SUBMIT_CYCLE_PROPOSAL',
          cycleId,
          mapCycle(cycle),
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (this.notificationsService) {
      this.notificationsService
        .notifyProposalSubmitted(cycleId, user.name, dto.notes)
        .catch((err) => this.logger.error(`notifyProposalSubmitted failed for ${cycleId}`, err));
    }
    return this.proposalRead.getCycleProposal(user, cycleId);
  }

  async forwardCycleProposalToRector(
    user: AuthUser,
    cycleId: string,
    dto: ForwardCycleProposalDto,
  ) {
    const cycle = await this.access.requireCycleInReadScope(user, cycleId);
    const canForward = canActAsAcademicAffairsApprover(user);
    if (!canForward) {
      throw new ForbiddenException(
        'Chỉ đại diện Phòng Đào tạo mới có quyền thẩm định và trình Ban Giám hiệu.',
      );
    }
    if (cycle.proposal?.status !== 'SUBMITTED_TO_ACADEMIC_AFFAIRS') {
      throw new BadRequestException({
        code: 'INVALID_PROPOSAL_STATUS',
        message:
          'Dự thảo phải ở trạng thái đã trình Phòng Đào tạo mới có thể thẩm định trình Ban Giám hiệu.',
      });
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          {
            $set: {
              'proposal.status': 'SUBMITTED_TO_RECTOR',
              'proposal.academicAffairsReviewedByUserId': user.id,
              'proposal.academicAffairsReviewedAt': new Date(),
              'proposal.academicAffairsNotes': dto.notes?.trim() || null,
            },
          },
          { returnDocument: 'after', session },
        );
        await this.audit.createAudit(
          user,
          'FORWARD_PROPOSAL_TO_RECTOR',
          cycleId,
          mapCycle(cycle),
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (this.notificationsService) {
      this.notificationsService
        .notifyProposalForwarded(cycleId, user.name, dto.notes)
        .catch((err) => this.logger.error(`notifyProposalForwarded failed for ${cycleId}`, err));
    }
    return this.proposalRead.getCycleProposal(user, cycleId);
  }

  async decideCycleProposalByRector(user: AuthUser, cycleId: string, dto: DecideCycleProposalDto) {
    const cycle = await this.access.requireCycleInReadScope(user, cycleId);
    const isLeadership = canActAsSchoolLeadershipApprover(user);
    const isAcademicAffairs = canActAsAcademicAffairsApprover(user);

    const isApprove = dto.action === RectorDecisionAction.APPROVE;

    if (isApprove) {
      if (!isLeadership) {
        throw new ForbiddenException(
          'Chỉ Ban Giám hiệu mới có quyền phê duyệt danh sách trúng tuyển.',
        );
      }
      if (cycle.proposal?.status !== 'SUBMITTED_TO_RECTOR') {
        throw new BadRequestException({
          code: 'PROPOSAL_NOT_SUBMITTED_TO_RECTOR',
          message:
            'Dự thảo phải được Phòng Đào tạo thẩm định và trình lên Ban Giám hiệu trước khi phê duyệt.',
        });
      }
    } else if (!isLeadership && !isAcademicAffairs) {
      throw new ForbiddenException(
        'Chỉ Ban Giám hiệu hoặc Phòng Đào tạo mới có quyền yêu cầu điều chỉnh danh sách.',
      );
    }

    if (cycle.publishedAt || cycle.proposal?.publishedAt) {
      throw new BadRequestException({
        code: 'PROPOSAL_ALREADY_PUBLISHED',
        message: 'Kết quả xét tuyển của đợt này đã được công bố, không thể thay đổi quyết định.',
      });
    }
    if (
      cycle.proposal?.status !== 'SUBMITTED_TO_RECTOR' &&
      cycle.proposal?.status !== 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
    ) {
      throw new BadRequestException({
        code: 'INVALID_PROPOSAL_STATUS',
        message: 'Dự thảo chưa được trình lên cấp phê duyệt.',
      });
    }

    if (isApprove && !dto.decisionNo?.trim()) {
      throw new BadRequestException({
        code: 'DECISION_NUMBER_REQUIRED',
        message: 'Vui lòng nhập Số Quyết định phê duyệt (vd: 242/QĐ-ĐHCN).',
      });
    }
    if (!isApprove && !dto.notes?.trim()) {
      throw new BadRequestException({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'Vui lòng nhập lý do yêu cầu điều chỉnh hoặc chỉ đạo của cấp phê duyệt.',
      });
    }

    const updateFields: Record<string, any> = {};
    const actAsRector =
      isLeadership && (isApprove || cycle.proposal?.status === 'SUBMITTED_TO_RECTOR');

    if (actAsRector) {
      updateFields['proposal.status'] = 'WAITING_ACADEMIC_AFFAIRS_RETURN';
      updateFields['proposal.rectorDecision'] = isApprove ? 'APPROVED' : 'REJECTED';
      updateFields['proposal.rectorReviewedByUserId'] = user.id;
      updateFields['proposal.rectorReviewedAt'] = new Date();
      updateFields['proposal.rectorNotes'] = dto.notes?.trim() || null;
      if (isApprove) {
        updateFields['proposal.rectorDecisionNo'] = dto.decisionNo!.trim();
        updateFields['proposal.rectorDecisionDate'] = dto.decisionDate
          ? new Date(dto.decisionDate)
          : new Date();
        updateFields['proposal.rectorSignerName'] = dto.signerName?.trim() || 'Hiệu trưởng';
      }
    } else if (isAcademicAffairs) {
      updateFields['proposal.status'] = 'REJECTED';
      updateFields['proposal.academicAffairsReviewedByUserId'] = user.id;
      updateFields['proposal.academicAffairsReviewedAt'] = new Date();
      updateFields['proposal.academicAffairsNotes'] = dto.notes?.trim() || null;
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          { $set: updateFields },
          { returnDocument: 'after', session },
        );
        await this.audit.createAudit(
          user,
          isApprove ? 'APPROVE_CYCLE_PROPOSAL' : 'REJECT_CYCLE_PROPOSAL',
          cycleId,
          mapCycle(cycle),
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (actAsRector && this.notificationsService) {
      this.notificationsService
        .notifyProposalDecidedByRectorToAcademicAffairs(
          cycleId,
          isApprove ? 'APPROVED' : 'REJECTED',
          isApprove ? dto.decisionNo!.trim() : undefined,
          dto.notes,
        )
        .catch((err) =>
          this.logger.error(`notifyProposalDecidedByRector failed for ${cycleId}`, err),
        );
    } else if (isAcademicAffairs && !isApprove && this.notificationsService) {
      this.notificationsService
        .notifyProposalRejected(cycleId, user.name, dto.notes)
        .catch((err) => this.logger.error(`notifyProposalRejected failed for ${cycleId}`, err));
    }
    return this.proposalRead.getCycleProposal(user, cycleId);
  }

  async returnCycleProposalResult(
    user: AuthUser,
    cycleId: string,
    dto: ReturnCycleProposalResultDto,
  ) {
    const cycle = await this.access.requireCycleInReadScope(user, cycleId);
    const canReturn = canActAsAcademicAffairsApprover(user);
    if (!canReturn) {
      throw new ForbiddenException(
        'Chỉ đại diện Phòng Đào tạo mới có quyền trả kết quả cho đơn vị.',
      );
    }
    if (cycle.proposal?.status !== 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
      throw new BadRequestException({
        code: 'INVALID_PROPOSAL_STATUS',
        message:
          'Dự thảo phải ở trạng thái Ban Giám hiệu đã có ý kiến và đang chờ Phòng Đào tạo trả kết quả.',
      });
    }

    const rectorDecision = cycle.proposal?.rectorDecision;
    const isApproved = rectorDecision === 'APPROVED';
    const finalStatus = isApproved ? 'APPROVED_BY_RECTOR' : 'REJECTED';

    const updateFields: Record<string, any> = {
      'proposal.status': finalStatus,
      'proposal.academicAffairsReturnedByUserId': user.id,
      'proposal.academicAffairsReturnedAt': new Date(),
      'proposal.academicAffairsReturnNotes': dto.notes?.trim() || null,
    };

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          { $set: updateFields },
          { returnDocument: 'after', session },
        );
        await this.audit.createAudit(
          user,
          'RETURN_PROPOSAL_RESULT',
          cycleId,
          mapCycle(cycle),
          updated,
          dto.notes || null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    if (this.notificationsService) {
      this.notificationsService
        .notifyProposalResultReturnedToCoordinator(
          cycleId,
          isApproved ? 'APPROVED' : 'REJECTED',
          dto.notes?.trim() || null,
          cycle.proposal?.rectorDecisionNo || undefined,
        )
        .catch((err) =>
          this.logger.error(`notifyProposalResultReturned failed for ${cycleId}`, err),
        );
    }

    return this.proposalRead.getCycleProposal(user, cycleId);
  }

  async publishCycleProposal(user: AuthUser, cycleId: string) {
    await this.access.requireCycleInReadScope(user, cycleId);
    const hasPublishPerm =
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      !Array.isArray(user.permissions) ||
      user.permissions.includes('PROPOSAL_CREATE') ||
      hasProposalApprovePermission(user);
    const canPublish =
      hasPublishPerm &&
      (user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
        user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
        user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
        hasProposalApprovePermission(user) ||
        this.access.canManageCycles(user));
    if (!canPublish) {
      throw new ForbiddenException('Bạn không có quyền công bố kết quả xét tuyển chính thức.');
    }
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    if (cycle.publishedAt || cycle.proposal?.publishedAt) {
      throw new BadRequestException({
        code: 'PROPOSAL_ALREADY_PUBLISHED',
        message: 'Kết quả xét tuyển của đợt này đã được công bố trước đó.',
      });
    }
    if (cycle.proposal?.status !== 'APPROVED_BY_RECTOR') {
      throw new BadRequestException({
        code: 'PROPOSAL_NOT_APPROVED_BY_RECTOR',
        message: 'Chỉ có thể công bố khi Ban Giám hiệu đã phê duyệt danh sách trúng tuyển.',
      });
    }

    const now = new Date();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await this.cycleModel.findByIdAndUpdate(
          cycleId,
          {
            $set: {
              publishedAt: now,
              'proposal.publishedAt': now,
              'proposal.publishedByUserId': user.id,
            },
          },
          { returnDocument: 'after', session },
        );

        if (cycle.proposal?.proposedCandidateIds?.length) {
          await this.applicationModel.updateMany(
            { _id: { $in: cycle.proposal.proposedCandidateIds } },
            { $set: { publishedAt: now } },
            { session },
          );
        }

        await this.audit.createAudit(
          user,
          'PUBLISH_CYCLE_PROPOSAL',
          cycleId,
          mapCycle(cycle),
          updated,
          null,
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    if (this.notificationsService) {
      this.notificationsService
        .notifyProposalPublishedToStudents(cycleId)
        .catch((err) =>
          this.logger.error(`notifyProposalPublishedToStudents failed for ${cycleId}`, err),
        );
    }
    return this.proposalRead.getCycleProposal(user, cycleId);
  }
}
