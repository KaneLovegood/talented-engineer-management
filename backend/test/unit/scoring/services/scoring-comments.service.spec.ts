import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../../../src/auth/auth.types';
import type { AuthUserDocument } from '../../../../src/auth/schemas/auth-user.schema';
import type { MailerService } from '../../../../src/notifications/mailer.service';
import type { NotificationsService } from '../../../../src/notifications/notifications.service';
import type {
  CreateScoringCommentDto,
  ReplyScoringCommentDto,
} from '../../../../src/scoring/dto/scoring-comment.dto';
import {
  type EmbeddedScoringComment,
  PublicationScope,
  type ScoringRuleSetDocument,
  type ScoringRuleSetEntity,
} from '../../../../src/scoring/schemas/scoring-set.schema';
import { ScoringAccess } from '../../../../src/scoring/services/scoring-access';
import { ScoringCommentsService } from '../../../../src/scoring/services/scoring-comments.service';

describe('ScoringCommentsService', () => {
  let service: ScoringCommentsService;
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
    roleCodes: ['MAJOR_HEAD'],
    ...overrides,
  });

  const mockLeanExec = (val: unknown = null) =>
    jest.fn().mockReturnValue({
      sort: () => ({ lean: () => ({ exec: jest.fn().mockResolvedValue(val) }) }),
      lean: () => ({ exec: jest.fn().mockResolvedValue(val) }),
    });

  const createEmbeddedComment = (
    overrides?: Partial<EmbeddedScoringComment>,
  ): EmbeddedScoringComment => ({
    _id: 'comment-123',
    targetType: 'GENERAL',
    content: 'Nội dung',
    author: { id: 'user-002', name: 'GV' },
    replies: [],
    isResolved: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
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
      comments: [],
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
        institutionalEmail: 'owner@iuh.edu.vn',
      }),
    };
    notificationsService = { createNotification: jest.fn().mockResolvedValue({}) };
    mailerService = { sendMail: jest.fn().mockResolvedValue(undefined) };
    scoringAccess = new ScoringAccess();

    service = new ScoringCommentsService(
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

    it('returns filtered embedded comments for authorized viewer', async () => {
      const matchingComment: EmbeddedScoringComment = {
        _id: 'c1',
        content: 'Bình luận 1',
        targetId: 'crit-1',
        targetType: 'CRITERION',
        author: { id: 'user-002', name: 'GV' },
        replies: [],
        isResolved: false,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      };
      const otherComment: EmbeddedScoringComment = {
        _id: 'c2',
        content: 'Bình luận khác',
        targetId: 'crit-2',
        targetType: 'GENERAL',
        author: { id: 'user-002', name: 'GV' },
        replies: [],
        isResolved: false,
        createdAt: new Date('2026-01-02T00:00:00Z'),
        updatedAt: new Date('2026-01-02T00:00:00Z'),
      };
      ruleSetModel.findOne!.mockReturnValue(
        createTestRuleSet({ comments: [otherComment, matchingComment] }),
      );

      const res = await service.listComments(
        'rs-001',
        { targetId: 'crit-1', targetType: 'CRITERION' },
        createTestUser(),
      );

      expect(res).toEqual([expect.objectContaining({ _id: 'c1', ruleSetId: 'rs-001' })]);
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

    it('embeds comment on ruleSet and dispatches notification to owner if author is not owner', async () => {
      const ruleSet = createTestRuleSet({ commenterCodes: ['GV002'] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const user = createTestUser();
      const dto: CreateScoringCommentDto = {
        content: 'Tiêu chí 1 cần cập nhật điểm',
        targetId: 'crit-01',
        targetType: 'CRITERION',
        targetLabel: 'Tiêu chí 1: Điểm GPA',
      };

      const result = await service.createComment('rs-001', dto, user);

      expect(ruleSet.comments).toHaveLength(1);
      expect(ruleSet.save).toHaveBeenCalled();
      expect(result).toEqual(
        expect.objectContaining({
          ruleSetId: 'rs-001',
          content: 'Tiêu chí 1 cần cập nhật điểm',
          targetId: 'crit-01',
          isResolved: false,
        }),
      );
      expect(notificationsService.createNotification).toHaveBeenCalled();
      expect(mailerService.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'owner@iuh.edu.vn' }),
      );
    });
  });

  describe('replyComment', () => {
    it('adds reply to embedded comment and notifies comment author', async () => {
      const embeddedComment = createEmbeddedComment({
        content: 'Thắc mắc về điểm',
        author: { id: 'author-original', name: 'Tác Giả Gốc' },
      });
      const ruleSet = createTestRuleSet({ canAnyoneComment: true, comments: [embeddedComment] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const replier = createTestUser({ id: 'replier-01', name: 'Người Trả Lời' });
      const dto: ReplyScoringCommentDto = { content: 'Đã giải thích xong.' };

      const res = await service.replyComment('rs-001', 'comment-123', dto, replier);

      expect(embeddedComment.replies).toHaveLength(1);
      expect(ruleSet.save).toHaveBeenCalled();
      expect(notificationsService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({ recipientUserId: 'author-original' }),
      );
      expect(res.replies).toHaveLength(1);
    });
  });

  describe('toggleResolveComment', () => {
    it('updates isResolved property of embedded comment', async () => {
      const embeddedComment = createEmbeddedComment({ content: 'Cần xem lại' });
      const ruleSet = createTestRuleSet({
        commenterCodes: ['GV002'],
        comments: [embeddedComment],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const res = await service.toggleResolveComment(
        'rs-001',
        'comment-123',
        { isResolved: true },
        createTestUser(),
      );

      expect(embeddedComment.isResolved).toBe(true);
      expect(ruleSet.save).toHaveBeenCalled();
      expect(res.isResolved).toBe(true);
    });
  });

  describe('deleteComment', () => {
    it('allows author of comment to delete', async () => {
      const embeddedComment = createEmbeddedComment({ content: 'Xóa giúp tôi' });
      const ruleSet = createTestRuleSet({ comments: [embeddedComment] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const author = createTestUser({ id: 'user-002' });
      const res = await service.deleteComment('rs-001', 'comment-123', author);

      expect(ruleSet.comments).toHaveLength(0);
      expect(ruleSet.save).toHaveBeenCalled();
      expect(res.message).toBe('Đã xóa bình luận thành công.');
    });

    it('rejects non-author non-owner with ForbiddenException', async () => {
      const embeddedComment = createEmbeddedComment({
        author: { id: 'different-author', name: 'Other' },
      });
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-id',
        comments: [embeddedComment],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const stranger = createTestUser({ id: 'stranger-id', roleCodes: ['FACULTY_ADMINISTRATOR'] });

      await expect(service.deleteComment('rs-001', 'comment-123', stranger)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('deleteReply', () => {
    it('allows reply author to delete their reply', async () => {
      const embeddedComment = createEmbeddedComment({
        content: 'Bình luận gốc',
        author: { id: 'comment-author', name: 'Root' },
        replies: [
          {
            _id: 'reply-1',
            author: { id: 'reply-author', name: 'Replier' },
            content: 'Reply 1',
            createdAt: new Date(),
          },
          {
            _id: 'reply-2',
            author: { id: 'other', name: 'Other' },
            content: 'Reply 2',
            createdAt: new Date(),
          },
        ],
      });
      const ruleSet = createTestRuleSet({ comments: [embeddedComment] });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);

      const replyAuthor = createTestUser({ id: 'reply-author' });
      const res = await service.deleteReply('rs-001', 'comment-123', 'reply-1', replyAuthor);

      expect(embeddedComment.replies).toHaveLength(1);
      expect(ruleSet.save).toHaveBeenCalled();
      expect(res.message).toBe('Đã xóa phản hồi thành công.');
    });
  });

  describe('publication scope & collaborative role enforcement', () => {
    it('blocks out-of-scope MAJOR_HEAD across list, create, reply, and resolve even when canAnyoneComment is true', async () => {
      const ruleSet = createTestRuleSet({
        publicationScope: PublicationScope.DEPARTMENT,
        managingDepartment: 'FACULTY_A',
        commenterCodes: [],
        canAnyoneComment: true,
        comments: [
          createEmbeddedComment({ _id: 'c-scope', author: { id: 'owner-id', name: 'Owner' } }),
        ],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      const outUser = createTestUser({
        id: 'out-user',
        institutionalCode: 'GV_OUT',
        facultyCodes: ['FACULTY_B'],
      });

      await expect(service.listComments('rs-001', {}, outUser)).rejects.toThrow(NotFoundException);
      await expect(
        service.createComment('rs-001', { content: 'Ngoài phạm vi' }, outUser),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.replyComment('rs-001', 'c-scope', { content: 'Trả lời' }, outUser),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.toggleResolveComment('rs-001', 'c-scope', { isResolved: true }, outUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows in-scope MAJOR_HEAD to createComment when canAnyoneComment is true', async () => {
      const ruleSet = createTestRuleSet({
        publicationScope: PublicationScope.DEPARTMENT,
        managingDepartment: 'FACULTY_A',
        commenterCodes: [],
        canAnyoneComment: true,
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      const inUser = createTestUser({
        id: 'in-user',
        institutionalCode: 'GV_IN',
        facultyCodes: ['FACULTY_A'],
      });

      const res = await service.createComment('rs-001', { content: 'Góp ý cùng khoa' }, inUser);
      expect(res.content).toBe('Góp ý cùng khoa');
      expect(ruleSet.save).toHaveBeenCalled();
    });

    it('rejects FACULTY_ADMINISTRATOR and SCHOOL_LEADERSHIP on createComment even in-scope with legacy commenterCodes', async () => {
      const ruleSet = createTestRuleSet({
        publicationScope: PublicationScope.DEPARTMENT,
        managingDepartment: 'FACULTY_A',
        commenterCodes: ['GV_RO'],
        canAnyoneComment: true,
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      const facultyAdmin = createTestUser({
        id: 'fa-1',
        institutionalCode: 'GV_RO',
        facultyCodes: ['FACULTY_A'],
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const schoolLeader = createTestUser({
        id: 'sl-1',
        institutionalCode: 'GV_RO',
        facultyCodes: ['FACULTY_A'],
        roleCodes: ['SCHOOL_LEADERSHIP'],
      });

      await expect(
        service.createComment('rs-001', { content: 'Thử bình luận' }, facultyAdmin),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.createComment('rs-001', { content: 'Thử bình luận' }, schoolLeader),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows SCHOOL_LEADERSHIP to listComments as oversight read-only viewer', async () => {
      const ruleSet = createTestRuleSet({
        publicationScope: PublicationScope.DEPARTMENT,
        managingDepartment: 'FACULTY_A',
        comments: [
          createEmbeddedComment({ _id: 'c-1', author: { id: 'owner-id', name: 'Owner' } }),
        ],
      });
      ruleSetModel.findOne!.mockReturnValue(ruleSet);
      const schoolLeader = createTestUser({
        id: 'sl-1',
        institutionalCode: 'BGH_01',
        facultyCodes: ['FACULTY_B'],
        roleCodes: ['SCHOOL_LEADERSHIP'],
      });

      const res = await service.listComments('rs-001', {}, schoolLeader);
      expect(res).toHaveLength(1);
      expect(res[0]._id).toBe('c-1');
    });
  });
});
