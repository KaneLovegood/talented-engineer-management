import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../../../src/auth/auth.types';
import type { AuthUserDocument } from '../../../../src/auth/schemas/auth-user.schema';
import type { MailerService } from '../../../../src/notifications/mailer.service';
import type { NotificationsService } from '../../../../src/notifications/notifications.service';
import type { UpdateRuleSetSharingDto } from '../../../../src/scoring/dto/sharing-rule-set.dto';
import {
  type EmbeddedAccessRequest,
  PublicationScope,
  type ScoringRuleSetDocument,
  type ScoringRuleSetEntity,
} from '../../../../src/scoring/schemas/scoring-set.schema';
import { ScoringAccess } from '../../../../src/scoring/services/scoring-access';
import { ScoringSharingService } from '../../../../src/scoring/services/scoring-sharing.service';

describe('ScoringSharingService - Collaborators & allowedCoordinatorIds', () => {
  let service: ScoringSharingService;
  let ruleSetModel: Partial<Record<keyof Model<ScoringRuleSetDocument>, jest.Mock>>;
  let authUserModel: Partial<Record<keyof Model<AuthUserDocument>, jest.Mock>>;
  let notificationsService: Partial<Record<keyof NotificationsService, jest.Mock>>;
  let mailerService: Partial<Record<keyof MailerService, jest.Mock>>;
  let scoringAccess: ScoringAccess;

  const createTestUser = (overrides?: Partial<AuthUser> & { userId?: string }): AuthUser => ({
    createdAt: null,
    email: 'owner@iuh.edu.vn',
    institutionalEmail: 'owner@iuh.edu.vn',
    facultyCodes: [],
    id: 'owner-id',
    institutionalCode: 'GV_OWNER',
    majorCodes: [],
    name: 'Chủ nhiệm bộ môn',
    programIds: [],
    roleCodes: ['MAJOR_HEAD'],
    ...overrides,
  });

  const mockLeanExec = (val: unknown = null) =>
    jest.fn().mockReturnValue({ lean: () => ({ exec: jest.fn().mockResolvedValue(val) }) });

  const createTestRuleSet = (overrides?: Partial<ScoringRuleSetEntity>): ScoringRuleSetDocument =>
    ({
      _id: 'rs-001',
      name: 'Bộ tiêu chí KSTN 2026',
      ownerMajorHeadId: 'owner-id',
      allowedCoordinatorIds: [],
      editorCodes: [],
      commenterCodes: [],
      viewerCodes: [],
      canAnyoneEdit: false,
      canAnyoneComment: false,
      accessRequests: [],
      save: jest.fn().mockResolvedValue(true),
      markModified: jest.fn(),
      ...overrides,
    }) as unknown as ScoringRuleSetDocument;

  beforeEach(() => {
    ruleSetModel = { findOne: jest.fn() };
    authUserModel = {
      findById: mockLeanExec({
        _id: 'owner-id',
        name: 'Chủ sở hữu',
        institutionalCode: 'GV_OWNER',
      }),
      find: mockLeanExec([
        {
          _id: 'u-ed',
          institutionalCode: 'GV_ED',
          name: 'Giảng viên Edit',
          institutionalEmail: 'ed@iuh.edu.vn',
          role: 'MAJOR_HEAD',
        },
        {
          _id: 'u-cm',
          institutionalCode: 'GV_CM',
          name: 'Giảng viên Comment',
          institutionalEmail: 'cm@iuh.edu.vn',
          role: 'KSTN_PROGRAM_COORDINATOR',
        },
        {
          _id: 'u-vw',
          institutionalCode: 'GV_VW',
          name: 'Giảng viên View',
          institutionalEmail: 'vw@iuh.edu.vn',
          role: 'FACULTY_ADMINISTRATOR',
        },
      ]),
      findOne: mockLeanExec(),
    };
    notificationsService = { createNotification: jest.fn().mockResolvedValue({}) };
    mailerService = { sendMail: jest.fn().mockResolvedValue(undefined) };
    scoringAccess = new ScoringAccess();

    service = new ScoringSharingService(
      ruleSetModel as unknown as Model<ScoringRuleSetDocument>,
      authUserModel as unknown as Model<AuthUserDocument>,
      notificationsService as unknown as NotificationsService,
      mailerService as unknown as MailerService,
      scoringAccess,
    );
  });

  it('updates sharing with dto.collaborators saving EDITOR and COMMENTER roles only', async () => {
    const ruleSet = createTestRuleSet();
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    const dto: UpdateRuleSetSharingDto = {
      collaborators: [
        { code: 'GV_ED', role: 3 },
        { code: 'GV_CM', role: 2 },
      ],
      canAnyoneComment: true,
    };

    const res = await service.updateSharing('rs-001', dto, owner);

    expect(ruleSet.allowedCoordinatorIds).toEqual([
      { code: 'GV_ED', role: 3 },
      { code: 'GV_CM', role: 2 },
    ]);
    expect(ruleSet.editorCodes).toEqual(['GV_ED']);
    expect(ruleSet.commenterCodes).toEqual(['GV_CM']);
    expect(ruleSet.viewerCodes).toEqual([]);
    expect(ruleSet.canAnyoneComment).toBe(true);
    expect(ruleSet.save).toHaveBeenCalled();

    expect(res.collaborators).toHaveLength(2);
    expect(res.collaborators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ institutionalCode: 'GV_ED', role: 'EDITOR' }),
        expect.objectContaining({ institutionalCode: 'GV_CM', role: 'COMMENTER' }),
      ]),
    );
  });

  it('omits legacy VIEWER entries and returns scope metadata and permissions in getSharing', async () => {
    const ruleSet = createTestRuleSet({
      publicationScope: PublicationScope.DEPARTMENT,
      managingDepartment: 'FIT',
      majorCode: 'KTPM',
      majorName: 'Kỹ thuật phần mềm',
      allowedCoordinatorIds: [
        { code: 'GV_ED', role: 3 },
        { code: 'GV_CM', role: 2 },
        { code: 'GV_VW', role: 1 },
      ],
      editorCodes: [],
      commenterCodes: [],
      viewerCodes: ['GV_VW'],
    });
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser({ facultyCodes: ['FIT'] });

    const res = await service.getSharing('rs-001', owner);

    expect(res.editorCodes).toEqual(['GV_ED']);
    expect(res.commenterCodes).toEqual(['GV_CM']);
    expect(res.viewerCodes).toEqual([]);
    expect(res.collaborators).toHaveLength(2);
    expect(res.publicationScope).toBe(PublicationScope.DEPARTMENT);
    expect(res.managingDepartment).toBe('FIT');
    expect(res.majorCode).toBe('KTPM');
    expect(res.majorName).toBe('Kỹ thuật phần mềm');
    expect(res.currentUserPermissions).toEqual({
      isOwner: true,
      canEdit: true,
      canComment: true,
      canManageSharing: true,
      canRequestAccess: false,
    });
  });

  it('cleans legacy role 1 entries and clears viewerCodes when approving embedded EDIT request', async () => {
    const embeddedRequest: EmbeddedAccessRequest = {
      _id: 'req-01',
      status: 'PENDING',
      requestType: 'EDIT',
      requesterCode: 'GV_NEW_ED',
      requesterId: 'user-new-ed',
      requesterEmail: 'newed@iuh.edu.vn',
      requesterName: 'GV New Ed',
      note: '',
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const ruleSet = createTestRuleSet({
      allowedCoordinatorIds: [{ code: 'GV_OLD', role: 1 }],
      editorCodes: [],
      viewerCodes: ['GV_OLD'],
      accessRequests: [embeddedRequest],
    });
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    await service.reviewAccessRequest('rs-001', 'req-01', { action: 'APPROVE' }, owner);

    expect(ruleSet.allowedCoordinatorIds).toEqual([{ code: 'GV_NEW_ED', role: 3 }]);
    expect(ruleSet.viewerCodes).toEqual([]);
    expect(ruleSet.editorCodes).toContain('GV_NEW_ED');
    expect(embeddedRequest.status).toBe('APPROVED');
    expect(ruleSet.save).toHaveBeenCalledTimes(1);
  });

  it('rejects VIEWER role (role 1) and viewerCodes in updateSharing with BadRequestException', async () => {
    const ruleSet = createTestRuleSet();
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    await expect(
      service.updateSharing('rs-001', { collaborators: [{ code: 'GV_VW', role: 1 }] }, owner),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.updateSharing('rs-001', { viewerCodes: ['GV_VW'] }, owner),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects non-collaborative read-only user in updateSharing with BadRequestException', async () => {
    const ruleSet = createTestRuleSet();
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    await expect(
      service.updateSharing('rs-001', { collaborators: [{ code: 'GV_VW', role: 2 }] }, owner),
    ).rejects.toThrow(
      new BadRequestException(
        'Chỉ có thể chia sẻ quyền Bình luận hoặc Chỉnh sửa cho Chủ nhiệm ngành và Người phụ trách chương trình.',
      ),
    );
  });

  it('strips owner code, prioritizes EDITOR over COMMENTER, and forces canAnyoneComment when canAnyoneEdit is true', async () => {
    const ruleSet = createTestRuleSet();
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    const dto: UpdateRuleSetSharingDto = {
      editorCodes: ['GV_OWNER', 'GV_ED'],
      commenterCodes: ['GV_OWNER', 'GV_ED', 'GV_CM'],
      canAnyoneEdit: true,
      canAnyoneComment: false,
    };

    const res = await service.updateSharing('rs-001', dto, owner);

    expect(ruleSet.editorCodes).toEqual(['GV_ED']);
    expect(ruleSet.commenterCodes).toEqual(['GV_CM']);
    expect(ruleSet.canAnyoneEdit).toBe(true);
    expect(ruleSet.canAnyoneComment).toBe(true);
    expect(res.canAnyoneComment).toBe(true);
  });

  it('rejects FACULTY_ADMINISTRATOR and SCHOOL_LEADERSHIP in createAccessRequest', async () => {
    const facultyAdmin = createTestUser({ id: 'fa-1', roleCodes: ['FACULTY_ADMINISTRATOR'] });
    const schoolLeader = createTestUser({ id: 'sl-1', roleCodes: ['SCHOOL_LEADERSHIP'] });

    await expect(
      service.createAccessRequest('rs-001', { requestType: 'COMMENT' }, facultyAdmin),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.createAccessRequest('rs-001', { requestType: 'EDIT' }, schoolLeader),
    ).rejects.toThrow(ForbiddenException);
  });
});
