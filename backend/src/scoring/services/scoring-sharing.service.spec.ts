import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { MailerService } from '../../notifications/mailer.service';
import type { NotificationsService } from '../../notifications/notifications.service';
import type {
  CreateRuleSetAccessRequestDto,
  ReviewRuleSetAccessRequestDto,
} from '../dto/rule-set-access-request.dto';
import type { UpdateRuleSetSharingDto } from '../dto/sharing-rule-set.dto';
import type { ScoringRuleSetDocument, ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import type { ScoringRuleSetAccessRequestDocument } from '../schemas/scoring-set-access-request.schema';
import { ScoringAccess } from './scoring-access';
import { ScoringSharingService } from './scoring-sharing.service';

describe('ScoringSharingService', () => {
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
    email: 'lecturer@iuh.edu.vn',
    institutionalEmail: 'lecturer@iuh.edu.vn',
    facultyCodes: [],
    id: 'user-001',
    institutionalCode: 'GV001',
    majorCodes: [],
    name: 'Giảng Viên A',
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
      editorCodes: ['GV002'],
      commenterCodes: ['GV003'],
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
      findById: mockLeanExec(),
      find: jest.fn(),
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

  describe('getSharing', () => {
    it('throws NotFoundException if ruleSet does not exist', async () => {
      ruleSetModel.findOne!.mockReturnValue(null);
      const user = createTestUser();

      await expect(service.getSharing('non-existent', user)).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if user is STUDENT', async () => {
      const ruleSet = createTestRuleSet();
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      const student = createTestUser({ roleCodes: ['STUDENT'] });

      await expect(service.getSharing(ruleSet._id, student)).rejects.toThrow(ForbiddenException);
    });

    it('returns sharing details with mapped collaborators and owner', async () => {
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV002'],
        commenterCodes: ['GV003'],
        canAnyoneEdit: true,
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      authUserModel.findById!.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: 'owner-id',
            name: 'Trưởng Ngành X',
            institutionalEmail: 'owner@iuh.edu.vn',
            institutionalCode: 'TN001',
          }),
        }),
      });

      authUserModel.find!.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue([
            {
              _id: 'u2',
              institutionalCode: 'GV002',
              name: 'Thầy Biên Tập',
              institutionalEmail: 'gv002@iuh.edu.vn',
            },
            {
              _id: 'u3',
              institutionalCode: 'GV003',
              name: 'Cô Bình Luận',
              institutionalEmail: 'gv003@iuh.edu.vn',
            },
          ]),
        }),
      });

      accessRequestModel.countDocuments!.mockResolvedValue(2);

      const user = createTestUser();
      const result = await service.getSharing(ruleSet._id, user);

      expect(result.ruleSetId).toBe(ruleSet._id);
      expect(result.ruleSetName).toBe(ruleSet.name);
      expect(result.owner.name).toBe('Trưởng Ngành X');
      expect(result.canAnyoneEdit).toBe(true);
      expect(result.pendingRequestsCount).toBe(2);
      expect(result.collaborators).toHaveLength(2);
      expect(result.collaborators[0]).toEqual({
        id: 'u2',
        institutionalCode: 'GV002',
        name: 'Thầy Biên Tập',
        email: 'gv002@iuh.edu.vn',
        role: 'EDITOR',
      });
      expect(result.collaborators[1]).toEqual({
        id: 'u3',
        institutionalCode: 'GV003',
        name: 'Cô Bình Luận',
        email: 'gv003@iuh.edu.vn',
        role: 'COMMENTER',
      });
    });
  });

  describe('updateSharing', () => {
    it('throws ForbiddenException if user is neither owner nor admin', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const unauthorizedUser = createTestUser({ id: 'stranger-id', roleCodes: ['MAJOR_HEAD'] });
      const dto: UpdateRuleSetSharingDto = { canAnyoneEdit: true };

      await expect(service.updateSharing(ruleSet._id, dto, unauthorizedUser)).rejects.toThrow(
        new ForbiddenException('Chỉ chủ sở hữu hoặc quản trị viên mới có quyền cập nhật chia sẻ.'),
      );
    });

    it('allows owner to update sharing settings and returns updated sharing info', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      authUserModel.findById!.mockReturnValue({
        lean: () => ({ exec: jest.fn().mockResolvedValue(null) }),
      });
      authUserModel.find!.mockReturnValue({
        lean: () => ({ exec: jest.fn().mockResolvedValue([]) }),
      });

      const owner = createTestUser({ id: 'owner-id' });
      const dto: UpdateRuleSetSharingDto = {
        editorCodes: ['GV010'],
        commenterCodes: ['GV020'],
        canAnyoneEdit: true,
        canAnyoneComment: true,
      };

      const result = await service.updateSharing(ruleSet._id, dto, owner);

      expect(ruleSet.editorCodes).toEqual(['GV010']);
      expect(ruleSet.commenterCodes).toEqual(['GV020']);
      expect(ruleSet.canAnyoneEdit).toBe(true);
      expect(ruleSet.canAnyoneComment).toBe(true);
      expect(ruleSet.save).toHaveBeenCalled();
      expect(result.canAnyoneEdit).toBe(true);
    });

    it('allows SYSTEM_ADMINISTRATOR to update sharing settings and dispatches notification', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id', editorCodes: ['GV010'] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      authUserModel.findById!.mockReturnValue({
        lean: () => ({ exec: jest.fn().mockResolvedValue(null) }),
      });
      authUserModel.find!.mockReturnValue({
        lean: () => ({
          exec: jest
            .fn()
            .mockResolvedValue([{ _id: 'u-10', institutionalCode: 'GV010', name: 'GV 10' }]),
        }),
      });
      const admin = createTestUser({ id: 'admin-id', roleCodes: ['SYSTEM_ADMINISTRATOR'] });
      const dto: UpdateRuleSetSharingDto = {
        editorCodes: ['GV010'],
        notifiedCodes: ['GV010'],
        message: 'Xin chào',
      };
      await service.updateSharing(ruleSet._id, dto, admin);
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: 'u-10',
          type: 'RULE_SET_SHARED',
          data: expect.objectContaining({ ruleSetId: ruleSet._id }),
        }),
      );
    });
  });

  describe('createAccessRequest', () => {
    it('throws ForbiddenException if user is a STUDENT', async () => {
      const student = createTestUser({ roleCodes: ['STUDENT'] });
      const dto: CreateRuleSetAccessRequestDto = { requestType: 'EDIT' };

      await expect(service.createAccessRequest('rs-001', dto, student)).rejects.toThrow(
        new ForbiddenException('Sinh viên không được phép yêu cầu quyền truy cập.'),
      );
    });

    it('throws BadRequestException if user already has a PENDING request', async () => {
      const ruleSet = createTestRuleSet();
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      accessRequestModel.findOne!.mockReturnValue({ _id: 'req-existing', status: 'PENDING' });

      const user = createTestUser({ id: 'requester-id' });
      const dto: CreateRuleSetAccessRequestDto = { requestType: 'EDIT' };

      await expect(service.createAccessRequest(ruleSet._id, dto, user)).rejects.toThrow(
        new BadRequestException('Bạn đã gửi yêu cầu cho bộ tiêu chí này và đang chờ duyệt.'),
      );
    });

    it('creates PENDING request and sends notifications to owner', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      accessRequestModel.findOne!.mockReturnValue(null);

      const createdReq = { _id: 'req-new', status: 'PENDING' };
      accessRequestModel.create!.mockResolvedValue(createdReq);

      authUserModel.findById!.mockReturnValue({
        lean: () => ({
          exec: jest.fn().mockResolvedValue({
            _id: 'owner-id',
            name: 'Trưởng Ngành X',
            institutionalEmail: 'owner@iuh.edu.vn',
          }),
        }),
      });

      const user = createTestUser({
        id: 'requester-id',
        institutionalCode: 'GV099',
        name: 'Giảng Viên Mới',
      });
      const dto: CreateRuleSetAccessRequestDto = { requestType: 'EDIT', note: 'Xin quyền sửa' };

      const res = await service.createAccessRequest(ruleSet._id, dto, user);

      expect(res.message).toBe('Đã gửi yêu cầu quyền truy cập thành công.');
      expect(res.requestId).toBe('req-new');
      expect(accessRequestModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          ruleSetId: ruleSet._id,
          requesterId: 'requester-id',
          requesterCode: 'GV099',
          requestType: 'EDIT',
          status: 'PENDING',
        }),
      );
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUserId: 'owner-id',
          type: 'RULE_SET_ACCESS_REQUESTED',
          data: expect.objectContaining({
            actionUrl: `/dashboard/scoring?id=${ruleSet._id}&modal=share`,
            ruleSetId: ruleSet._id,
          }),
        }),
      );
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'owner@iuh.edu.vn',
          subject: expect.stringContaining(ruleSet.name),
          text: expect.stringContaining(`/dashboard/scoring?id=${ruleSet._id}&modal=share`),
          html: expect.stringContaining(`/dashboard/scoring?id=${ruleSet._id}&modal=share`),
        }),
      );
    });
  });

  describe('listAccessRequests', () => {
    it('throws ForbiddenException if user is not owner or admin', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const stranger = createTestUser({ id: 'stranger-id', roleCodes: ['MAJOR_HEAD'] });
      await expect(service.listAccessRequests(ruleSet._id, stranger)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns access requests list sorted descending by createdAt', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockRequests = [{ _id: 'req-1' }, { _id: 'req-2' }];
      accessRequestModel.find!.mockReturnValue({
        sort: () => ({
          lean: () => ({
            exec: jest.fn().mockResolvedValue(mockRequests),
          }),
        }),
      });

      const owner = createTestUser({ id: 'owner-id' });
      const result = await service.listAccessRequests(ruleSet._id, owner);

      expect(result).toEqual(mockRequests);
      expect(accessRequestModel.find).toHaveBeenCalledWith({ ruleSetId: ruleSet._id });
    });
  });

  describe('reviewAccessRequest', () => {
    it('throws NotFoundException if request does not exist', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      accessRequestModel.findOne!.mockReturnValue(null);

      const owner = createTestUser({ id: 'owner-id' });
      const dto: ReviewRuleSetAccessRequestDto = { action: 'APPROVE' };

      await expect(service.reviewAccessRequest(ruleSet._id, 'req-404', dto, owner)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws BadRequestException if request is already processed', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockRequest = {
        _id: 'req-1',
        status: 'APPROVED',
      };
      accessRequestModel.findOne!.mockReturnValue(mockRequest);

      const owner = createTestUser({ id: 'owner-id' });
      const dto: ReviewRuleSetAccessRequestDto = { action: 'APPROVE' };

      await expect(service.reviewAccessRequest(ruleSet._id, 'req-1', dto, owner)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('approves EDIT request: adds to editorCodes and saves', async () => {
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-id',
        editorCodes: [],
        commenterCodes: ['GV099'],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockRequest = {
        _id: 'req-1',
        status: 'PENDING',
        requestType: 'EDIT',
        requesterCode: 'GV099',
        requesterId: 'req-user-id',
        requesterEmail: 'gv099@iuh.edu.vn',
        save: jest.fn().mockResolvedValue(true),
      };
      accessRequestModel.findOne!.mockReturnValue(mockRequest);

      const owner = createTestUser({ id: 'owner-id' });
      const dto: ReviewRuleSetAccessRequestDto = { action: 'APPROVE', note: 'Đã duyệt cho thầy' };

      const res = await service.reviewAccessRequest(ruleSet._id, 'req-1', dto, owner);

      expect(res.message).toBe(
        'Đã phê duyệt yêu cầu và gửi email kèm thông báo hệ thống tới người được cấp quyền.',
      );
      expect(mockRequest.status).toBe('APPROVED');
      expect(mockRequest.save).toHaveBeenCalled();
      expect(ruleSet.editorCodes).toContain('GV099');
      expect(ruleSet.commenterCodes).not.toContain('GV099');
      expect(ruleSet.save).toHaveBeenCalled();
      expect(notificationsService.createNotification).toHaveBeenCalled();
      expect(mailerService.sendMail).toHaveBeenCalled();
    });

    it('approves COMMENT request: adds to commenterCodes', async () => {
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-id',
        editorCodes: [],
        commenterCodes: ['GV001'],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockRequest = {
        _id: 'req-2',
        status: 'PENDING',
        requestType: 'COMMENT',
        requesterCode: 'GV050',
        requesterId: 'req-user-50',
        requesterEmail: '',
        save: jest.fn().mockResolvedValue(true),
      };
      accessRequestModel.findOne!.mockReturnValue(mockRequest);
      authUserModel.findById = mockLeanExec({ institutionalEmail: 'gv050@iuh.edu.vn' });

      const owner = createTestUser({ id: 'owner-id' });
      const dto: ReviewRuleSetAccessRequestDto = { action: 'APPROVE' };

      const res = await service.reviewAccessRequest(ruleSet._id, 'req-2', dto, owner);

      expect(res.message).toBe(
        'Đã phê duyệt yêu cầu và gửi email kèm thông báo hệ thống tới người được cấp quyền.',
      );
      expect(ruleSet.commenterCodes).toContain('GV050');
      expect(ruleSet.save).toHaveBeenCalled();
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'gv050@iuh.edu.vn' }),
      );
    });

    it('rejects request: sets status to REJECTED and does not modify ruleSet codes', async () => {
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-id',
        editorCodes: ['GV001'],
        commenterCodes: [],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockRequest = {
        _id: 'req-3',
        status: 'PENDING',
        requestType: 'EDIT',
        requesterCode: 'GV077',
        requesterId: 'req-user-77',
        requesterEmail: 'gv077@iuh.edu.vn',
        save: jest.fn().mockResolvedValue(true),
      };
      accessRequestModel.findOne!.mockReturnValue(mockRequest);

      const owner = createTestUser({ id: 'owner-id' });
      const dto: ReviewRuleSetAccessRequestDto = { action: 'REJECT', note: 'Không phù hợp' };

      const res = await service.reviewAccessRequest(ruleSet._id, 'req-3', dto, owner);

      expect(res.message).toBe('Đã từ chối yêu cầu.');
      expect(mockRequest.status).toBe('REJECTED');
      expect(mockRequest.save).toHaveBeenCalled();
      expect(ruleSet.editorCodes).not.toContain('GV077');
      expect(ruleSet.save).not.toHaveBeenCalled();
      expect(notificationsService.createNotification).toHaveBeenCalled();
    });
  });
});
