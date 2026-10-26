import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { MailerService } from '../../notifications/mailer.service';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { UpdateRuleSetSharingDto } from '../dto/sharing-rule-set.dto';
import type { ScoringRuleSetDocument, ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetAccessRequestDocument } from '../schemas/scoring-set-access-request.schema';
import { ScoringAccess } from './scoring-access';
import { ScoringSharingService } from './scoring-sharing.service';

describe('ScoringSharingService - Collaborators & allowedCoordinatorIds', () => {
  let service: ScoringSharingService;
  let ruleSetModel: Partial<Record<keyof Model<ScoringRuleSetDocument>, jest.Mock>>;
  let accessRequestModel: Partial<
    Record<keyof Model<ScoringRuleSetAccessRequestDocument>, jest.Mock>
  >;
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
      save: jest.fn().mockResolvedValue(true),
      ...overrides,
    }) as unknown as ScoringRuleSetDocument;

  beforeEach(() => {
    ruleSetModel = { findOne: jest.fn() };
    accessRequestModel = {
      countDocuments: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
    };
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
        },
        {
          _id: 'u-cm',
          institutionalCode: 'GV_CM',
          name: 'Giảng viên Comment',
          institutionalEmail: 'cm@iuh.edu.vn',
        },
        {
          _id: 'u-vw',
          institutionalCode: 'GV_VW',
          name: 'Giảng viên View',
          institutionalEmail: 'vw@iuh.edu.vn',
        },
      ]),
      findOne: mockLeanExec(),
    };
    notificationsService = { createNotification: jest.fn().mockResolvedValue({}) };
    mailerService = { sendMail: jest.fn().mockResolvedValue(undefined) };
    scoringAccess = new ScoringAccess();

    service = new ScoringSharingService(
      ruleSetModel as unknown as Model<ScoringRuleSetDocument>,
      accessRequestModel as unknown as Model<ScoringRuleSetAccessRequestDocument>,
      authUserModel as unknown as Model<AuthUserDocument>,
      notificationsService as unknown as NotificationsService,
      mailerService as unknown as MailerService,
      scoringAccess,
    );
  });

  it('updates sharing with dto.collaborators saving numeric roles to allowedCoordinatorIds', async () => {
    const ruleSet = createTestRuleSet();
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    const dto: UpdateRuleSetSharingDto = {
      collaborators: [
        { code: 'GV_ED', role: 3 },
        { code: 'GV_CM', role: 2 },
        { code: 'GV_VW', role: 1 },
      ],
      canAnyoneComment: true,
    };

    const res = await service.updateSharing('rs-001', dto, owner);

    expect(ruleSet.allowedCoordinatorIds).toEqual([
      { code: 'GV_ED', role: 3 },
      { code: 'GV_CM', role: 2 },
      { code: 'GV_VW', role: 1 },
    ]);
    expect(ruleSet.editorCodes).toEqual(['GV_ED']);
    expect(ruleSet.commenterCodes).toEqual(['GV_CM']);
    expect(ruleSet.viewerCodes).toEqual(['GV_VW']);
    expect(ruleSet.canAnyoneComment).toBe(true);
    expect(ruleSet.save).toHaveBeenCalled();

    expect(res.collaborators).toHaveLength(3);
    expect(res.collaborators).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ institutionalCode: 'GV_ED', role: 'EDITOR' }),
        expect.objectContaining({ institutionalCode: 'GV_CM', role: 'COMMENTER' }),
        expect.objectContaining({ institutionalCode: 'GV_VW', role: 'VIEWER' }),
      ]),
    );
  });

  it('extracts collaborators from allowedCoordinatorIds during getSharing', async () => {
    const ruleSet = createTestRuleSet({
      allowedCoordinatorIds: [
        { code: 'GV_ED', role: 3 },
        { code: 'GV_CM', role: 2 },
        { code: 'GV_VW', role: 1 },
      ],
      editorCodes: [],
      commenterCodes: [],
      viewerCodes: [],
    });
    ruleSetModel.findOne!.mockReturnValue(ruleSet);
    const owner = createTestUser();

    const res = await service.getSharing('rs-001', owner);

    expect(res.editorCodes).toContain('GV_ED');
    expect(res.commenterCodes).toContain('GV_CM');
    expect(res.viewerCodes).toContain('GV_VW');
    expect(res.collaborators).toHaveLength(3);
  });

  it('updates allowedCoordinatorIds with role 3 when approving EDIT request', async () => {
    const ruleSet = createTestRuleSet({
      allowedCoordinatorIds: [{ code: 'GV_OLD', role: 1 }],
      editorCodes: [],
    });
    ruleSetModel.findOne!.mockReturnValue(ruleSet);

    const mockRequest = {
      _id: 'req-01',
      status: 'PENDING',
      requestType: 'EDIT',
      requesterCode: 'GV_NEW_ED',
      requesterId: 'user-new-ed',
      requesterEmail: 'newed@iuh.edu.vn',
      save: jest.fn().mockResolvedValue(true),
    };
    accessRequestModel.findOne!.mockReturnValue(mockRequest);
    const owner = createTestUser();

    await service.reviewAccessRequest('rs-001', 'req-01', { action: 'APPROVE' }, owner);

    expect(ruleSet.allowedCoordinatorIds).toEqual([
      { code: 'GV_OLD', role: 1 },
      { code: 'GV_NEW_ED', role: 3 },
    ]);
    expect(ruleSet.editorCodes).toContain('GV_NEW_ED');
    expect(ruleSet.save).toHaveBeenCalled();
  });
});
