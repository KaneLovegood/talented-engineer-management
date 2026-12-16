import { ForbiddenException } from '@nestjs/common';

import type { AuthUser, RoleCode } from '../../../../src/auth/auth.types';
import {
  PublicationScope,
  type ScoringRuleSetEntity,
} from '../../../../src/scoring/schemas/scoring-set.schema';
import {
  COLLABORATIVE_SCORING_ROLES,
  evaluateRuleSetPermissions,
  isCollaborativeScoringUser,
  READ_ONLY_SCORING_ROLES,
  type RuleSetPermissions,
  ScoringAccess,
} from '../../../../src/scoring/services/scoring-access';

describe('ScoringAccess & evaluateRuleSetPermissions', () => {
  let scoringAccess: ScoringAccess;

  beforeEach(() => {
    scoringAccess = new ScoringAccess();
  });

  const expectedPerms = (overrides?: Partial<RuleSetPermissions>): RuleSetPermissions => ({
    isOwner: false,
    canEdit: false,
    canComment: false,
    canManageSharing: false,
    canRequestAccess: false,
    ...overrides,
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

  describe('isCollaborativeScoringUser', () => {
    it('returns true for collaborative roles without STUDENT', () => {
      for (const role of COLLABORATIVE_SCORING_ROLES) {
        expect(isCollaborativeScoringUser({ roleCodes: [role] })).toBe(true);
      }
    });

    it('returns false for STUDENT even when paired with collaborative role', () => {
      expect(isCollaborativeScoringUser({ roleCodes: ['STUDENT', 'MAJOR_HEAD'] })).toBe(false);
    });

    it('returns false for all read-only roles and SYSTEM_ADMINISTRATOR', () => {
      for (const role of [...READ_ONLY_SCORING_ROLES, 'SYSTEM_ADMINISTRATOR'] as RoleCode[]) {
        expect(isCollaborativeScoringUser({ roleCodes: [role] })).toBe(false);
      }
    });
  });

  describe('assertRuleSetViewer', () => {
    it('rejects STUDENT with ForbiddenException and exact error message', () => {
      const studentUser = createTestUser({ id: 'student-001', roleCodes: ['STUDENT'] });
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
        expect(() =>
          scoringAccess.assertRuleSetViewer(createTestUser({ roleCodes: [role] })),
        ).not.toThrow();
      }
    });

    it('rejects user with unknown or empty roles with general forbidden message', () => {
      expect(() => scoringAccess.assertRuleSetViewer(createTestUser({ roleCodes: [] }))).toThrow(
        new ForbiddenException('Bạn không có quyền xem bộ tiêu chí đánh giá.'),
      );
    });
  });

  describe('evaluateRuleSetPermissions', () => {
    it('always returns all false for STUDENT regardless of ownership, codes, or flags', () => {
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

      expect(
        evaluateRuleSetPermissions(student, ruleSet, { isWithinPublicationScope: true }),
      ).toEqual(expectedPerms());
    });

    it('grants full ownership + sharing permissions to ruleSet owner (via user.id or user.userId)', () => {
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-major-head-id' });
      const byId = createTestUser({ id: 'owner-major-head-id', roleCodes: ['MAJOR_HEAD'] });
      const byUserId = createTestUser({
        id: 'different-id',
        userId: 'owner-major-head-id',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });

      const ownerResult = expectedPerms({
        isOwner: true,
        canEdit: true,
        canComment: true,
        canManageSharing: true,
      });
      expect(evaluateRuleSetPermissions(byId, ruleSet)).toEqual(ownerResult);
      expect(evaluateRuleSetPermissions(byUserId, ruleSet)).toEqual(ownerResult);
    });

    it('grants edit, comment, and manageSharing to SYSTEM_ADMINISTRATOR without isOwner', () => {
      const admin = createTestUser({ id: 'admin-id', roleCodes: ['SYSTEM_ADMINISTRATOR'] });
      const ruleSet = createTestRuleSet({ ownerMajorHeadId: 'owner-major-head-id' });

      expect(evaluateRuleSetPermissions(admin, ruleSet)).toEqual(
        expectedPerms({ canEdit: true, canComment: true, canManageSharing: true }),
      );
    });

    it('blocks all read-only roles even with anyone flags, legacy codes, or coordinator entries', () => {
      for (const role of READ_ONLY_SCORING_ROLES) {
        const readOnlyUser = createTestUser({
          id: 'ro-user-id',
          institutionalCode: 'RO001',
          roleCodes: [role],
        });
        const ruleSet = createTestRuleSet({
          editorCodes: ['RO001'],
          commenterCodes: ['RO001'],
          allowedCoordinatorIds: ['ro-user-id', { code: 'RO001', role: 3 }],
          canAnyoneEdit: true,
          canAnyoneComment: true,
        });

        expect(
          evaluateRuleSetPermissions(readOnlyUser, ruleSet, { isWithinPublicationScope: true }),
        ).toEqual(expectedPerms());
      }
    });

    it('grants edit and comment when collaborative user matches editorCodes (with trimming)', () => {
      const editorUser = createTestUser({
        id: 'lecturer-002',
        institutionalCode: '  GV002  ',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });
      const ruleSet = createTestRuleSet({ editorCodes: [' GV002 ', 'GV003'] });

      expect(
        evaluateRuleSetPermissions(editorUser, ruleSet, { isWithinPublicationScope: false }),
      ).toEqual(expectedPerms({ canEdit: true, canComment: true, canRequestAccess: false }));
    });

    it('grants comment + canRequestAccess when collaborative user matches commenterCodes (with trimming)', () => {
      const commenterUser = createTestUser({
        id: 'lecturer-003',
        institutionalCode: 'GV003',
        roleCodes: ['MAJOR_HEAD'],
      });
      const ruleSet = createTestRuleSet({ editorCodes: ['GV002'], commenterCodes: [' GV003 '] });

      expect(
        evaluateRuleSetPermissions(commenterUser, ruleSet, { isWithinPublicationScope: false }),
      ).toEqual(expectedPerms({ canComment: true, canRequestAccess: true }));
    });

    it('applies canAnyoneEdit and canAnyoneComment only when isWithinPublicationScope is true', () => {
      const coordinator = createTestUser({
        id: 'coord-001',
        institutionalCode: 'GV999',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });
      const editRuleSet = createTestRuleSet({ canAnyoneEdit: true, canAnyoneComment: false });
      const commentRuleSet = createTestRuleSet({ canAnyoneEdit: false, canAnyoneComment: true });

      expect(evaluateRuleSetPermissions(coordinator, editRuleSet)).toEqual(
        expectedPerms({ canRequestAccess: true }),
      );
      expect(
        evaluateRuleSetPermissions(coordinator, editRuleSet, { isWithinPublicationScope: true }),
      ).toEqual(expectedPerms({ canEdit: true, canComment: true, canRequestAccess: false }));

      expect(
        evaluateRuleSetPermissions(coordinator, commentRuleSet, {
          isWithinPublicationScope: false,
        }),
      ).toEqual(expectedPerms({ canRequestAccess: true }));
      expect(
        evaluateRuleSetPermissions(coordinator, commentRuleSet, { isWithinPublicationScope: true }),
      ).toEqual(expectedPerms({ canComment: true, canRequestAccess: true }));
    });

    it('returns canRequestAccess true only when collaborative user has no edit grant', () => {
      const user = createTestUser({ institutionalCode: '', roleCodes: ['MAJOR_HEAD'] });
      const ruleSet = createTestRuleSet({ editorCodes: ['GV001'] });

      expect(evaluateRuleSetPermissions(user, ruleSet)).toEqual(
        expectedPerms({ canRequestAccess: true }),
      );
    });

    it('evaluates allowedCoordinatorIds roles 3, 2, 1 and legacy strings for collaborative roles', () => {
      const editor = createTestUser({ institutionalCode: 'GV_ED', roleCodes: ['MAJOR_HEAD'] });
      const commenter = createTestUser({
        institutionalCode: 'GV_CM',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });
      const viewer = createTestUser({ institutionalCode: 'GV_VW', roleCodes: ['MAJOR_HEAD'] });
      const legacyCoord = createTestUser({
        id: 'coord-legacy',
        institutionalCode: '',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });

      const ruleSet = createTestRuleSet({
        allowedCoordinatorIds: [
          { code: 'GV_ED', role: 3 },
          { code: 'GV_CM', role: 2 },
          { code: 'GV_VW', role: 1 },
          'coord-legacy',
        ],
      });

      expect(evaluateRuleSetPermissions(editor, ruleSet)).toEqual(
        expectedPerms({ canEdit: true, canComment: true }),
      );
      expect(evaluateRuleSetPermissions(commenter, ruleSet)).toEqual(
        expectedPerms({ canComment: true, canRequestAccess: true }),
      );
      expect(evaluateRuleSetPermissions(viewer, ruleSet)).toEqual(
        expectedPerms({ canRequestAccess: true }),
      );
      expect(evaluateRuleSetPermissions(legacyCoord, ruleSet)).toEqual(
        expectedPerms({ canEdit: true, canComment: true }),
      );
    });

    it('delegates identically via scoringAccess.evaluateRuleSetPermissions with options', () => {
      const user = createTestUser({ institutionalCode: 'GV999', roleCodes: ['MAJOR_HEAD'] });
      const ruleSet = createTestRuleSet({ canAnyoneComment: true });
      const options = { isWithinPublicationScope: true };

      expect(scoringAccess.evaluateRuleSetPermissions(user, ruleSet, options)).toEqual(
        evaluateRuleSetPermissions(user, ruleSet, options),
      );
    });
  });

  describe('assertRuleSetEditor', () => {
    it('throws ForbiddenException when lacking edit permissions or out of scope', () => {
      const user = createTestUser({
        id: 'no-edit-user',
        institutionalCode: 'GV_NO_EDIT',
        roleCodes: ['MAJOR_HEAD'],
      });
      const privateRuleSet = createTestRuleSet({ editorCodes: ['GV001'] });
      const scopedRuleSet = createTestRuleSet({ canAnyoneEdit: true });

      expect(() => scoringAccess.assertRuleSetEditor(user, privateRuleSet)).toThrow(
        new ForbiddenException('Bạn không có quyền chỉnh sửa bộ tiêu chí này.'),
      );
      expect(() =>
        scoringAccess.assertRuleSetEditor(user, scopedRuleSet, {
          isWithinPublicationScope: false,
        }),
      ).toThrow(ForbiddenException);
    });

    it('does not throw for owner, direct editor, or in-scope canAnyoneEdit', () => {
      const owner = createTestUser({ id: 'owner-id', roleCodes: ['MAJOR_HEAD'] });
      const editor = createTestUser({
        institutionalCode: 'GV001',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });
      expect(() =>
        scoringAccess.assertRuleSetEditor(
          owner,
          createTestRuleSet({ ownerMajorHeadId: 'owner-id' }),
        ),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertRuleSetEditor(editor, createTestRuleSet({ editorCodes: ['GV001'] })),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertRuleSetEditor(editor, createTestRuleSet({ canAnyoneEdit: true }), {
          isWithinPublicationScope: true,
        }),
      ).not.toThrow();
    });
  });

  describe('assertRuleSetCommenter', () => {
    it('throws ForbiddenException when lacking comment permissions or out of scope', () => {
      const user = createTestUser({
        id: 'no-comment-user',
        institutionalCode: 'GV_NO_COMMENT',
        roleCodes: ['MAJOR_HEAD'],
      });
      const privateRuleSet = createTestRuleSet({ commenterCodes: ['GV001'] });
      const scopedRuleSet = createTestRuleSet({ canAnyoneComment: true });

      expect(() => scoringAccess.assertRuleSetCommenter(user, privateRuleSet)).toThrow(
        new ForbiddenException('Bạn không có quyền bình luận bộ tiêu chí này.'),
      );
      expect(() =>
        scoringAccess.assertRuleSetCommenter(user, scopedRuleSet, {
          isWithinPublicationScope: false,
        }),
      ).toThrow(ForbiddenException);
    });

    it('does not throw for commenterCodes, editorCodes, or in-scope canAnyoneComment', () => {
      const commenter = createTestUser({ institutionalCode: 'GV002', roleCodes: ['MAJOR_HEAD'] });
      const editor = createTestUser({
        institutionalCode: 'GV001',
        roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
      });
      expect(() =>
        scoringAccess.assertRuleSetCommenter(
          commenter,
          createTestRuleSet({ commenterCodes: ['GV002'] }),
        ),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertRuleSetCommenter(editor, createTestRuleSet({ editorCodes: ['GV001'] })),
      ).not.toThrow();
      expect(() =>
        scoringAccess.assertRuleSetCommenter(
          commenter,
          createTestRuleSet({ canAnyoneComment: true }),
          { isWithinPublicationScope: true },
        ),
      ).not.toThrow();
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
