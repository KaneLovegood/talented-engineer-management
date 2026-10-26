import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import type { AuthUserDocument } from '../../auth/schemas/auth-user.schema';
import type { MailerService } from '../../notifications/mailer.service';
import type { NotificationsService } from '../../notifications/notifications.service';
import type { CreateScoringCommentDto, ReplyScoringCommentDto } from '../dto/scoring-comment.dto';
import type { ScoringRuleSetCommentDocument } from '../schemas/scoring-comment.schema';
import type { ScoringRuleSetDocument, ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import { ScoringAccess } from './scoring-access';
import { ScoringCommentsService } from './scoring-comments.service';

describe('ScoringCommentsService', () => {
  let service: ScoringCommentsService;
  let commentModel: Partial<Record<keyof Model<ScoringRuleSetCommentDocument>, jest.Mock>>;
  let ruleSetModel: Partial<Record<keyof Model<ScoringRuleSetDocument>, jest.Mock>>;
  let authUserModel: Partial<Record<keyof Model<AuthUserDocument>, jest.Mock>>;
  let notificationsService: Partial<Record<keyof NotificationsService, jest.Mock>>;
  let mailerService: Partial<Record<keyof MailerService, jest.Mock>>;
  let scoringAccess: ScoringAccess;

  const createTestUser = (overrides?: Partial<AuthUser> & { userId?: string }): AuthUser => ({
    createdAt: null,
    email: 'commenter@iuh.edu.vn',
    institutionalEmail: 'commenter@iuh.edu.vn',
    facultyCodes: [],
    id: 'user-002',
    institutionalCode: 'GV002',
    majorCodes: [],
    name: 'Giảng Viên Commenter',
    programIds: [],
    roleCodes: ['FACULTY_ADMINISTRATOR'],
    ...overrides,
  });

  const mockLeanExec = (val: unknown = null) =>
    jest.fn().mockReturnValue({
      sort: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue(val) }) }),
      lean: () => ({ exec: jest.fn().mockResolvedValue(val) }),
    });

  const createTestRuleSet = (overrides?: Partial<ScoringRuleSetEntity>): ScoringRuleSetDocument =>
    ({
      _id: 'rs-001',
      name: 'Bộ tiêu chí KSTN 2026',
      ownerMajorHeadId: 'owner-id',
      allowedCoordinatorIds: [],
      editorCodes: [],
      commenterCodes: ['GV002'],
      canAnyoneEdit: false,
      canAnyoneComment: false,
      ...overrides,
    }) as unknown as ScoringRuleSetDocument;

  beforeEach(() => {
    commentModel = {
      create: jest.fn(),
      find: mockLeanExec([]),
      findOne: jest.fn(),
      deleteOne: jest.fn().mockResolvedValue({ deletedCount: 1 }),
    };
    ruleSetModel = { findOne: jest.fn() };
    authUserModel = {
      findById: mockLeanExec({
        _id: 'owner-id',
        name: 'Chủ sở hữu',
        institutionalEmail: 'owner@iuh.edu.vn',
      }),
    };
    notificationsService = { createNotification: jest.fn().mockResolvedValue({}) };
    mailerService = { sendMail: jest.fn().mockResolvedValue(undefined) };
    scoringAccess = new ScoringAccess();

    service = new ScoringCommentsService(
      commentModel as unknown as Model<ScoringRuleSetCommentDocument>,
      ruleSetModel as unknown as Model<ScoringRuleSetDocument>,
      authUserModel as unknown as Model<AuthUserDocument>,
      notificationsService as unknown as NotificationsService,
      mailerService as unknown as MailerService,
      scoringAccess,
    );
  });

  describe('listComments', () => {
    it('throws NotFoundException if ruleSet does not exist', async () => {
      ruleSetModel.findOne!.mockReturnValue(null);
      await expect(service.listComments('rs-404', {}, createTestUser())).rejects.toThrow(
        NotFoundException,
      );
    });

    it('rejects STUDENT with ForbiddenException', async () => {
      ruleSetModel.findOne!.mockReturnValue(createTestRuleSet());
      const student = createTestUser({ roleCodes: ['STUDENT'] });
      await expect(service.listComments('rs-001', {}, student)).rejects.toThrow(ForbiddenException);
    });

    it('returns comments for authorized viewer with filter parameters', async () => {
      const mockComments = [{ _id: 'c1', content: 'Bình luận 1', targetId: 'crit-1' }];
      commentModel.find = mockLeanExec(mockComments);
      ruleSetModel.findOne!.mockReturnValue(createTestRuleSet());

      const res = await service.listComments(
        'rs-001',
        { targetId: 'crit-1', targetType: 'CRITERION' },
        createTestUser(),
      );

      expect(commentModel.find).toHaveBeenCalledWith({
        ruleSetId: 'rs-001',
        targetId: 'crit-1',
        targetType: 'CRITERION',
      });
      expect(res).toEqual(mockComments);
    });
  });

  describe('createComment', () => {
    it('rejects user without comment permission', async () => {
      ruleSetModel.findOne!.mockReturnValue(
        createTestRuleSet({ commenterCodes: [], editorCodes: [], canAnyoneComment: false }),
      );
      const unauthorized = createTestUser({ institutionalCode: 'GV_NO_PERM' });
      const dto: CreateScoringCommentDto = { content: 'Cần sửa tiêu chí này' };

      await expect(service.createComment('rs-001', dto, unauthorized)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('creates comment and dispatches notification to owner if author is not owner', async () => {
      const ruleSet = createTestRuleSet({ commenterCodes: ['GV002'] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockCreated = {
        _id: 'new-comment-id',
        ruleSetId: 'rs-001',
        content: 'Tiêu chí 1 cần cập nhật điểm',
        targetId: 'crit-01',
        targetType: 'CRITERION',
        targetLabel: 'Tiêu chí 1: Điểm GPA',
        author: { id: 'user-002', name: 'Giảng Viên Commenter', email: 'commenter@iuh.edu.vn' },
        replies: [],
        isResolved: false,
        toObject: () => mockCreated,
      };
      commentModel.create!.mockResolvedValue(mockCreated);

      const user = createTestUser();
      const dto: CreateScoringCommentDto = {
        content: 'Tiêu chí 1 cần cập nhật điểm',
        targetId: 'crit-01',
        targetType: 'CRITERION',
        targetLabel: 'Tiêu chí 1: Điểm GPA',
      };

      const result = await service.createComment('rs-001', dto, user);

      expect(commentModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          ruleSetId: 'rs-001',
          content: 'Tiêu chí 1 cần cập nhật điểm',
          targetId: 'crit-01',
          isResolved: false,
        }),
      );
      expect(result._id).toBe('new-comment-id');
      expect(notificationsService.createNotification).toHaveBeenCalled();
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'owner@iuh.edu.vn' }),
      );
    });
  });

  describe('replyComment', () => {
    it('adds reply to comment and notifies comment author', async () => {
      const ruleSet = createTestRuleSet({ canAnyoneComment: true });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockCommentDoc = {
        _id: 'comment-123',
        ruleSetId: 'rs-001',
        content: 'Thắc mắc về điểm',
        author: { id: 'author-original', name: 'Tác GiẢ Gốc' },
        replies: [] as unknown[],
        save: jest.fn().mockResolvedValue(true),
        toObject() {
          return this;
        },
      };
      commentModel.findOne!.mockReturnValue(mockCommentDoc);

      const replier = createTestUser({ id: 'replier-01', name: 'Người Trả Lời' });
      const dto: ReplyScoringCommentDto = { content: 'Đã giải thích xong.' };

      const res = await service.replyComment('rs-001', 'comment-123', dto, replier);

      expect(mockCommentDoc.replies).toHaveLength(1);
      expect(mockCommentDoc.save).toHaveBeenCalled();
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ recipientUserId: 'author-original' }),
      );
      expect(res.replies).toHaveLength(1);
    });
  });

  describe('toggleResolveComment', () => {
    it('updates isResolved property of comment', async () => {
      const ruleSet = createTestRuleSet({ commenterCodes: ['GV002'] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockCommentDoc = {
        _id: 'comment-123',
        ruleSetId: 'rs-001',
        isResolved: false,
        save: jest.fn().mockResolvedValue(true),
        toObject() {
          return this;
        },
      };
      commentModel.findOne!.mockReturnValue(mockCommentDoc);

      const res = await service.toggleResolveComment(
        'rs-001',
        'comment-123',
        { isResolved: true },
        createTestUser(),
      );

      expect(mockCommentDoc.isResolved).toBe(true);
      expect(mockCommentDoc.save).toHaveBeenCalled();
      expect(res.isResolved).toBe(true);
    });
  });

  describe('deleteComment', () => {
    it('allows author of comment to delete', async () => {
      const ruleSet = createTestRuleSet();
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockCommentDoc = {
        _id: 'comment-123',
        ruleSetId: 'rs-001',
        author: { id: 'user-002' },
      };
      commentModel.findOne!.mockReturnValue(mockCommentDoc);

      const author = createTestUser({ id: 'user-002' });
      const res = await service.deleteComment('rs-001', 'comment-123', author);

      expect(commentModel.deleteOne).toHaveBeenCalledWith({ _id: 'comment-123' });
      expect(res.message).toBe('Đã xóa bình luận thành công.');
    });

    it('rejects non-author non-owner with ForbiddenException', async () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-id' });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockCommentDoc = {
        _id: 'comment-123',
        ruleSetId: 'rs-001',
        author: { id: 'different-author' },
      };
      commentModel.findOne!.mockReturnValue(mockCommentDoc);

      const stranger = createTestUser({ id: 'stranger-id', roleCodes: ['FACULTY_ADMINISTRATOR'] });

      await expect(service.deleteComment('rs-001', 'comment-123', stranger)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('deleteReply', () => {
    it('allows reply author to delete their reply', async () => {
      const ruleSet = createTestRuleSet();
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const mockCommentDoc = {
        _id: 'comment-123',
        ruleSetId: 'rs-001',
        author: { id: 'comment-author' },
        replies: [
          { _id: 'reply-1', author: { id: 'reply-author' } },
          { _id: 'reply-2', author: { id: 'other' } },
        ],
        save: jest.fn().mockResolvedValue(true),
      };
      commentModel.findOne!.mockReturnValue(mockCommentDoc);

      const replyAuthor = createTestUser({ id: 'reply-author' });
      const res = await service.deleteReply('rs-001', 'comment-123', 'reply-1', replyAuthor);

      expect(mockCommentDoc.replies).toHaveLength(1);
      expect(mockCommentDoc.save).toHaveBeenCalled();
      expect(res.message).toBe('Đã xóa phản hồi thành công.');
    });
  });
});
