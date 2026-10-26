import { ForbiddenException } from '@nestjs/common';

import type { AuthUser, RoleCode } from '../../auth/auth.types';
import { PublicationScope, type ScoringRuleSetEntity } from '../schemas/scoring-set.schema';
import { evaluateRuleSetPermissions, ScoringAccess } from './scoring-access';

describe('ScoringAccess & evaluateRuleSetPermissions', () => {
  let scoringAccess: ScoringAccess;

  beforeEach(() => {
    scoringAccess = new ScoringAccess();
  });

  const createTestUser = (overrides?: Partial<AuthUser> & { userId?: string }): AuthUser => ({
    createdAt: null,
    email: 'lecturer@example.edu.vn',
    facultyCodes: [],
    id: 'user-001',
    institutionalCode: 'GV001',
    majorCodes: [],
    name: 'Giảng Viên Test',
    programIds: [],
    roleCodes: ['MAJOR_HEAD'],
    ...overrides,
  });

  const createTestRuleSet = (overrides?: Partial<ScoringRuleSetEntity>): ScoringRuleSetEntity => ({
    _id: 'rule-set-001',
    name: 'Bộ tiêu chí KSTN 2026',
    description: 'Mô tả bộ tiêu chí',
    publicationScope: PublicationScope.DEPARTMENT,
    ownerMajorHeadId: 'owner-major-head-id',
    entryCohortCode: '2026',
    isActive: true,
    deletedAt: null,
    isSystemTemplate: false,
    templateCode: null,
    templateKind: null,
    allowedCoordinatorIds: [],
    editorCodes: [],
    commenterCodes: [],
    viewerCodes: [],
    canAnyoneEdit: false,
    canAnyoneComment: false,
    applicationFormTemplate: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  describe('assertRuleSetViewer', () => {
    it('rejects STUDENT with ForbiddenException and exact error message', () => {
      const studentUser = createTestUser({
        id: 'student-001',
        roleCodes: ['STUDENT'],
      });

      expect(() => scoringAccess.assertRuleSetViewer(studentUser)).toThrow(
        new ForbiddenException('Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí.'),
      );
    });

    it('rejects user containing STUDENT role even if they have other roles', () => {
      const multiRoleUser = createTestUser({
        id: 'student-and-staff',
        roleCodes: ['STUDENT', 'FACULTY_ADMINISTRATOR'],
      });

      expect(() => scoringAccess.assertRuleSetViewer(multiRoleUser)).toThrow(
        new ForbiddenException('Sinh viên không được phép truy cập hệ thống quản lý bộ tiêu chí.'),
      );
    });

    it('allows all authorized staff, lecturer, and administrator roles', () => {
      const allowedRoles: RoleCode[] = [
        'SCHOOL_LEADERSHIP',
        'ACADEMIC_AFFAIRS_REPRESENTATIVE',
        'KSTN_PROGRAM_COORDINATOR',
        'MAJOR_HEAD',
        'FACULTY_LEADERSHIP_REPRESENTATIVE',
        'FACULTY_ADMINISTRATOR',
        'SYSTEM_ADMINISTRATOR',
      ];

      for (const role of allowedRoles) {
        const authorizedUser = createTestUser({ roleCodes: [role] });
        expect(() => scoringAccess.assertRuleSetViewer(authorizedUser)).not.toThrow();
      }
    });

    it('rejects user with unknown or empty roles with general forbidden message', () => {
      const userWithoutRoles = createTestUser({ roleCodes: [] });
      expect(() => scoringAccess.assertRuleSetViewer(userWithoutRoles)).toThrow(
        new ForbiddenException('Bạn không có quyền xem bộ tiêu chí đánh giá.'),
      );
    });
  });

  describe('evaluateRuleSetPermissions', () => {
    it('always returns all false for STUDENT regardless of ownership, editor/commenter codes, or anyone flags', () => {
      const student = createTestUser({
        id: 'owner-major-head-id',
        institutionalCode: 'SV001',
        roleCodes: ['STUDENT'],
      });

      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-major-head-id',
        editorCodes: ['SV001'],
        commenterCodes: ['SV001'],
        canAnyoneEdit: true,
        canAnyoneComment: true,
      });

      const perms = evaluateRuleSetPermissions(student, ruleSet);
      expect(perms).toEqual({
        canEdit: false,
        canComment: false,
        isOwner: false,
      });
    });

    it('grants full ownership permissions to ruleSet owner (matched via user.id)', () => {
      const ownerUser = createTestUser({
        id: 'owner-major-head-id',
        roleCodes: ['MAJOR_HEAD'],
      });
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-major-head-id',
      });

      const perms = evaluateRuleSetPermissions(ownerUser, ruleSet);
      expect(perms).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: true,
      });
    });

    it('grants full ownership permissions to ruleSet owner when matched via user.userId', () => {
      const ownerUser = createTestUser({
        id: 'different-id',
        userId: 'owner-major-head-id',
        roleCodes: ['MAJOR_HEAD'],
      });
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-major-head-id',
      });

      const perms = evaluateRuleSetPermissions(ownerUser, ruleSet);
      expect(perms).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: true,
      });
    });

    it('grants edit and comment permissions to SYSTEM_ADMINISTRATOR without isOwner flag', () => {
      const admin = createTestUser({
        id: 'admin-user-id',
        roleCodes: ['SYSTEM_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-major-head-id',
      });

      const perms = evaluateRuleSetPermissions(admin, ruleSet);
      expect(perms).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: false,
      });
    });

    it('grants canEdit and canComment when institutionalCode is in editorCodes', () => {
      const editorUser = createTestUser({
        id: 'lecturer-002',
        institutionalCode: 'GV002',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV002', 'GV003'],
        commenterCodes: [],
      });

      const perms = evaluateRuleSetPermissions(editorUser, ruleSet);
      expect(perms).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: false,
      });
    });

    it('handles whitespace around institutionalCode when matching editorCodes', () => {
      const editorUser = createTestUser({
        institutionalCode: '  GV002  ',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV002'],
      });

      const perms = evaluateRuleSetPermissions(editorUser, ruleSet);
      expect(perms).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: false,
      });
    });

    it('grants only canComment when institutionalCode is in commenterCodes', () => {
      const commenterUser = createTestUser({
        id: 'lecturer-003',
        institutionalCode: 'GV003',
        roleCodes: ['ACADEMIC_AFFAIRS_REPRESENTATIVE'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV002'],
        commenterCodes: ['GV003'],
      });

      const perms = evaluateRuleSetPermissions(commenterUser, ruleSet);
      expect(perms).toEqual({
        canEdit: false,
        canComment: true,
        isOwner: false,
      });
    });

    it('grants canEdit and canComment when canAnyoneEdit is true for non-students', () => {
      const strangerUser = createTestUser({
        id: 'stranger-001',
        institutionalCode: 'GV999',
        roleCodes: ['SCHOOL_LEADERSHIP'],
      });
      const ruleSet = createTestRuleSet({
        canAnyoneEdit: true,
        canAnyoneComment: false,
      });

      const perms = evaluateRuleSetPermissions(strangerUser, ruleSet);
      expect(perms).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: false,
      });
    });

    it('grants only canComment when canAnyoneComment is true for non-students', () => {
      const strangerUser = createTestUser({
        id: 'stranger-002',
        institutionalCode: 'GV999',
        roleCodes: ['SCHOOL_LEADERSHIP'],
      });
      const ruleSet = createTestRuleSet({
        canAnyoneEdit: false,
        canAnyoneComment: true,
      });

      const perms = evaluateRuleSetPermissions(strangerUser, ruleSet);
      expect(perms).toEqual({
        canEdit: false,
        canComment: true,
        isOwner: false,
      });
    });

    it('returns all false when non-student has no match in editorCodes, commenterCodes, and flags are false', () => {
      const unauthorizedLecturer = createTestUser({
        id: 'unauthorized-001',
        institutionalCode: 'GV404',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'other-owner-id',
        editorCodes: ['GV001', 'GV002'],
        commenterCodes: ['GV003'],
        canAnyoneEdit: false,
        canAnyoneComment: false,
      });

      const perms = evaluateRuleSetPermissions(unauthorizedLecturer, ruleSet);
      expect(perms).toEqual({
        canEdit: false,
        canComment: false,
        isOwner: false,
      });
    });

    it('handles empty institutionalCode gracefully', () => {
      const userWithoutCode = createTestUser({
        institutionalCode: '',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV001'],
      });

      const perms = evaluateRuleSetPermissions(userWithoutCode, ruleSet);
      expect(perms).toEqual({
        canEdit: false,
        canComment: false,
        isOwner: false,
      });
    });

    it('evaluates permissions from allowedCoordinatorIds with roles 1, 2, and 3', () => {
      const editor = createTestUser({
        institutionalCode: 'GV_ED',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const commenter = createTestUser({
        institutionalCode: 'GV_CM',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const viewer = createTestUser({
        institutionalCode: 'GV_VW',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });

      const ruleSet = createTestRuleSet({
        allowedCoordinatorIds: [
          { code: 'GV_ED', role: 3 },
          { code: 'GV_CM', role: 2 },
          { code: 'GV_VW', role: 1 },
        ],
      });

      expect(evaluateRuleSetPermissions(editor, ruleSet)).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: false,
      });
      expect(evaluateRuleSetPermissions(commenter, ruleSet)).toEqual({
        canEdit: false,
        canComment: true,
        isOwner: false,
      });
      expect(evaluateRuleSetPermissions(viewer, ruleSet)).toEqual({
        canEdit: false,
        canComment: false,
        isOwner: false,
      });
    });

    it('supports legacy string IDs in allowedCoordinatorIds granting edit permission', () => {
      const coord = createTestUser({ id: 'coord-legacy', roleCodes: ['KSTN_PROGRAM_COORDINATOR'] });
      const ruleSet = createTestRuleSet({
        allowedCoordinatorIds: ['coord-legacy'],
      });
      expect(evaluateRuleSetPermissions(coord, ruleSet)).toEqual({
        canEdit: true,
        canComment: true,
        isOwner: false,
      });
    });

    it('works identically via scoringAccess.evaluateRuleSetPermissions method', () => {
      const user = createTestUser({
        institutionalCode: 'GV002',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV002'],
      });

      expect(scoringAccess.evaluateRuleSetPermissions(user, ruleSet)).toEqual(
        evaluateRuleSetPermissions(user, ruleSet),
      );
    });
  });

  describe('assertRuleSetEditor', () => {
    it('throws ForbiddenException when user lacks edit permissions', () => {
      const unauthorizedUser = createTestUser({
        id: 'no-edit-user',
        institutionalCode: 'GV_NO_EDIT',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV001'],
      });

      expect(() => scoringAccess.assertRuleSetEditor(unauthorizedUser, ruleSet)).toThrow(
        new ForbiddenException('Bạn không có quyền chỉnh sửa bộ tiêu chí này.'),
      );
    });

    it('does not throw when user has edit permissions via editorCodes', () => {
      const editor = createTestUser({
        institutionalCode: 'GV001',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV001'],
      });

      expect(() => scoringAccess.assertRuleSetEditor(editor, ruleSet)).not.toThrow();
    });

    it('does not throw when user is the owner', () => {
      const owner = createTestUser({
        id: 'owner-id',
        roleCodes: ['MAJOR_HEAD'],
      });
      const ruleSet = createTestRuleSet({
        ownerMajorHeadId: 'owner-id',
      });

      expect(() => scoringAccess.assertRuleSetEditor(owner, ruleSet)).not.toThrow();
    });
  });

  describe('assertRuleSetCommenter', () => {
    it('throws ForbiddenException when user lacks comment permissions', () => {
      const unauthorizedUser = createTestUser({
        id: 'no-comment-user',
        institutionalCode: 'GV_NO_COMMENT',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        commenterCodes: ['GV001'],
      });

      expect(() => scoringAccess.assertRuleSetCommenter(unauthorizedUser, ruleSet)).toThrow(
        new ForbiddenException('Bạn không có quyền bình luận bộ tiêu chí này.'),
      );
    });

    it('does not throw when user has comment permissions via commenterCodes', () => {
      const commenter = createTestUser({
        institutionalCode: 'GV002',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        commenterCodes: ['GV002'],
      });

      expect(() => scoringAccess.assertRuleSetCommenter(commenter, ruleSet)).not.toThrow();
    });

    it('does not throw when user is an editor (editor includes commenter rights)', () => {
      const editor = createTestUser({
        institutionalCode: 'GV001',
        roleCodes: ['FACULTY_ADMINISTRATOR'],
      });
      const ruleSet = createTestRuleSet({
        editorCodes: ['GV001'],
        commenterCodes: [],
      });

      expect(() => scoringAccess.assertRuleSetCommenter(editor, ruleSet)).not.toThrow();
    });
  });

  describe('regression tests for existing role assertions', () => {
    it('assertCriteriaManager allows MAJOR_HEAD, KSTN_PROGRAM_COORDINATOR, SYSTEM_ADMINISTRATOR', () => {
      expect(() =>
        scoringAccess.assertCriteriaManager(createTestUser({ roleCodes: ['MAJOR_HEAD'] })),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertCriteriaManager(
          createTestUser({ roleCodes: ['KSTN_PROGRAM_COORDINATOR'] }),
        ),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertCriteriaManager(
          createTestUser({ roleCodes: ['SYSTEM_ADMINISTRATOR'] }),
        ),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertCriteriaManager(
          createTestUser({ roleCodes: ['FACULTY_ADMINISTRATOR'] }),
        ),
      ).toThrow(ForbiddenException);
    });

    it('assertSystemAdministrator only allows SYSTEM_ADMINISTRATOR', () => {
      expect(() =>
        scoringAccess.assertSystemAdministrator(
          createTestUser({ roleCodes: ['SYSTEM_ADMINISTRATOR'] }),
        ),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertSystemAdministrator(createTestUser({ roleCodes: ['MAJOR_HEAD'] })),
      ).toThrow(ForbiddenException);
    });
  });
});
