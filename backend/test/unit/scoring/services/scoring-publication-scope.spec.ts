import type { Model } from 'mongoose';

import type { AuthUser } from '../../../../src/auth/auth.types';
import type { FacultyDocument } from '../../../../src/programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../../../src/programs/schemas/program.schema';
import {
  PublicationScope,
  type ScoringRuleSetEntity,
} from '../../../../src/scoring/schemas/scoring-set.schema';
import {
  evaluateRuleSetPermissions,
  type RuleSetPermissions,
} from '../../../../src/scoring/services/scoring-access';
import {
  isUserWithinPublicationScope,
  resolveUserOrganizationScope,
  type UserOrganizationScope,
} from '../../../../src/scoring/services/scoring-publication-scope';

function createQueryChain<T>(result: T) {
  return {
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(result),
  };
}

function createUser(overrides?: Partial<AuthUser>): AuthUser {
  return {
    createdAt: null,
    email: 'head@example.edu.vn',
    facultyCodes: [],
    id: 'user-001',
    institutionalCode: 'GV001',
    majorCodes: [],
    name: 'Trưởng Ngành Test',
    programIds: [],
    roleCodes: ['MAJOR_HEAD'],
    ...overrides,
  };
}

function createRuleSet(overrides?: Partial<ScoringRuleSetEntity>): ScoringRuleSetEntity {
  return {
    _id: 'rule-set-001',
    name: 'Bộ tiêu chí KSTN 2026',
    description: 'Mô tả',
    publicationScope: PublicationScope.DEPARTMENT,
    managingDepartment: 'FIT',
    majorCode: 'SE',
    ownerMajorHeadId: 'owner-id',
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
  };
}

const perms = (overrides?: Partial<RuleSetPermissions>): RuleSetPermissions => ({
  isOwner: false,
  canEdit: false,
  canComment: false,
  canManageSharing: false,
  canRequestAccess: false,
  ...overrides,
});

describe('scoring-publication-scope & scope-aware collaboration matrix', () => {
  describe('resolveUserOrganizationScope', () => {
    it('expands direct codes, programIds, major -> faculty lookup, and unique departmentNames', async () => {
      const programModel = {
        find: jest
          .fn()
          .mockReturnValue(createQueryChain([{ facultyCode: ' fit ', majorCode: ' se ' }])),
      } as unknown as Pick<Model<ProgramDocument>, 'find'>;

      const facultyFindMock = jest
        .fn()
        .mockReturnValueOnce(
          createQueryChain([
            {
              code: 'FEE',
              majors: [{ _id: 'm-1', code: 'EE', name: 'Kỹ thuật Điện', isActive: true }],
            },
          ]),
        )
        .mockReturnValueOnce(
          createQueryChain([
            { name: '  Khoa Công nghệ Thông tin  ' },
            { name: 'Khoa Công nghệ Thông tin' },
            { name: 'Khoa Điện - Điện tử' },
          ]),
        );
      const facultyModel = { find: facultyFindMock } as unknown as Pick<
        Model<FacultyDocument>,
        'find'
      >;

      const user = createUser({
        facultyCodes: [' fce ', ''],
        majorCodes: [' ee '],
        programIds: ['prog-1'],
      });

      const scope = await resolveUserOrganizationScope(user, programModel, facultyModel);
      expect(scope).toEqual({
        departmentNames: ['Khoa Công nghệ Thông tin', 'Khoa Điện - Điện tử'],
        facultyCodes: ['FCE', 'FIT', 'FEE'],
        majorCodes: ['EE', 'SE'],
      });
      expect(facultyFindMock).toHaveBeenNthCalledWith(1, {
        'majors.code': { $in: ['EE', 'SE'] },
      });
      expect(facultyFindMock).toHaveBeenNthCalledWith(2, {
        code: { $in: ['FCE', 'FIT', 'FEE'] },
      });
    });

    it('handles null/undefined models and empty arrays safely without throwing', async () => {
      const user = createUser({
        facultyCodes: [' fit '],
        majorCodes: [' se '],
        programIds: ['prog-1'],
      });

      await expect(resolveUserOrganizationScope(user, null, undefined)).resolves.toEqual({
        departmentNames: [],
        facultyCodes: ['FIT'],
        majorCodes: ['SE'],
      });

      const emptyUser = createUser({ facultyCodes: [], majorCodes: [], programIds: [] });
      const programFind = jest.fn();
      const facultyFind = jest.fn();
      await expect(
        resolveUserOrganizationScope(
          emptyUser,
          { find: programFind } as unknown as Pick<Model<ProgramDocument>, 'find'>,
          { find: facultyFind } as unknown as Pick<Model<FacultyDocument>, 'find'>,
        ),
      ).resolves.toEqual({ departmentNames: [], facultyCodes: [], majorCodes: [] });
      expect(programFind).not.toHaveBeenCalled();
      expect(facultyFind).not.toHaveBeenCalled();
    });
  });

  describe('isUserWithinPublicationScope', () => {
    const emptyScope: UserOrganizationScope = {
      departmentNames: [],
      facultyCodes: [],
      majorCodes: [],
    };
    const fitScope: UserOrganizationScope = {
      departmentNames: ['Khoa Công nghệ Thông tin'],
      facultyCodes: ['FIT'],
      majorCodes: ['SE'],
    };

    it('returns true for SCHOOL_WIDE even with empty scope', () => {
      expect(
        isUserWithinPublicationScope(emptyScope, {
          publicationScope: PublicationScope.SCHOOL_WIDE,
        }),
      ).toBe(true);
    });

    it('evaluates DEPARTMENT by faculty code, Vietnamese faculty name case-insensitively, or majorCode', () => {
      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.DEPARTMENT,
          managingDepartment: 'fit',
          majorCode: 'CS',
        }),
      ).toBe(true);

      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.DEPARTMENT,
          managingDepartment: '  khoa công nghệ thông tin  ',
        }),
      ).toBe(true);

      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.DEPARTMENT,
          managingDepartment: 'OTHER_FACULTY',
          majorCode: 'se',
        }),
      ).toBe(true);

      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.DEPARTMENT,
          managingDepartment: 'Khoa Cơ khí',
          majorCode: 'ME',
        }),
      ).toBe(false);
    });

    it('evaluates SECTOR strictly by majorCode and returns false for same faculty different major or missing majorCode', () => {
      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.SECTOR,
          managingDepartment: 'FIT',
          majorCode: ' se ',
        }),
      ).toBe(true);

      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.SECTOR,
          managingDepartment: 'FIT',
          majorCode: 'CS',
        }),
      ).toBe(false);

      expect(
        isUserWithinPublicationScope(fitScope, {
          publicationScope: PublicationScope.SECTOR,
          managingDepartment: 'FIT',
          majorCode: undefined,
        }),
      ).toBe(false);
    });
  });

  describe('evaluateRuleSetPermissions scope + invite matrix', () => {
    const majorHead = createUser({ institutionalCode: 'GV_MH', roleCodes: ['MAJOR_HEAD'] });
    const coordinator = createUser({
      institutionalCode: 'GV_COORD',
      roleCodes: ['KSTN_PROGRAM_COORDINATOR'],
    });

    it('grants comment only (+ canRequestAccess) in-scope and denies out-of-scope when canAnyoneComment is true', () => {
      const ruleSet = createRuleSet({ canAnyoneComment: true, canAnyoneEdit: false });

      expect(
        evaluateRuleSetPermissions(majorHead, ruleSet, { isWithinPublicationScope: true }),
      ).toEqual(perms({ canComment: true, canRequestAccess: true }));
      expect(
        evaluateRuleSetPermissions(coordinator, ruleSet, { isWithinPublicationScope: true }),
      ).toEqual(perms({ canComment: true, canRequestAccess: true }));

      expect(
        evaluateRuleSetPermissions(majorHead, ruleSet, { isWithinPublicationScope: false }),
      ).toEqual(perms({ canRequestAccess: true }));
    });

    it('grants edit & comment in-scope and denies collaboration out-of-scope when canAnyoneEdit is true', () => {
      const ruleSet = createRuleSet({ canAnyoneEdit: true, canAnyoneComment: false });

      expect(
        evaluateRuleSetPermissions(majorHead, ruleSet, { isWithinPublicationScope: true }),
      ).toEqual(perms({ canEdit: true, canComment: true, canRequestAccess: false }));

      expect(
        evaluateRuleSetPermissions(majorHead, ruleSet, { isWithinPublicationScope: false }),
      ).toEqual(perms({ canRequestAccess: true }));
    });

    it('allows out-of-scope MAJOR_HEAD via explicit editorCodes/commenterCodes and revokes when removed', () => {
      const invitedEditorRuleSet = createRuleSet({ editorCodes: ['GV_MH'] });
      expect(
        evaluateRuleSetPermissions(majorHead, invitedEditorRuleSet, {
          isWithinPublicationScope: false,
        }),
      ).toEqual(perms({ canEdit: true, canComment: true, canRequestAccess: false }));

      const invitedCommenterRuleSet = createRuleSet({ commenterCodes: ['GV_MH'] });
      expect(
        evaluateRuleSetPermissions(majorHead, invitedCommenterRuleSet, {
          isWithinPublicationScope: false,
        }),
      ).toEqual(perms({ canComment: true, canRequestAccess: true }));

      const uninvitedRuleSet = createRuleSet({ editorCodes: [], commenterCodes: [] });
      expect(
        evaluateRuleSetPermissions(majorHead, uninvitedRuleSet, {
          isWithinPublicationScope: false,
        }),
      ).toEqual(perms({ canRequestAccess: true }));
    });
  });
});
