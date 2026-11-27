import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { type FacultyDocument, flattenFacultyMajors } from '../../programs/schemas/faculty.schema';
import type { ProgramDocument } from '../../programs/schemas/program.schema';
import { PublicationScope, type ScoringRuleSetEntity } from '../schemas/scoring-set.schema';

export interface UserOrganizationScope {
  departmentNames: string[];
  facultyCodes: string[];
  majorCodes: string[];
}

function addNormalizedCode(target: Set<string>, value?: string | null): void {
  const normalized = value?.trim().toUpperCase();
  if (normalized) {
    target.add(normalized);
  }
}

function hasFindMethod<T extends { find: unknown }>(model?: T | null): model is T {
  return typeof model?.find === 'function';
}

function normalizeToken(value?: string | null): string {
  return (value ?? '').trim().toLocaleUpperCase('vi');
}

function buildNormalizedSet(values: string[] | undefined): Set<string> {
  return new Set((values ?? []).map(normalizeToken).filter(Boolean));
}

export async function resolveUserOrganizationScope(
  user: AuthUser,
  programModel?: Pick<Model<ProgramDocument>, 'find'> | null,
  facultyModel?: Pick<Model<FacultyDocument>, 'find'> | null,
): Promise<UserOrganizationScope> {
  const facultyCodes = new Set<string>();
  const majorCodes = new Set<string>();
  (user.facultyCodes ?? []).forEach((code) => addNormalizedCode(facultyCodes, code));
  (user.majorCodes ?? []).forEach((code) => addNormalizedCode(majorCodes, code));

  if ((user.programIds?.length ?? 0) > 0 && hasFindMethod(programModel)) {
    const assignedPrograms = await programModel
      .find({ _id: { $in: user.programIds } })
      .select({ facultyCode: 1, majorCode: 1 })
      .lean()
      .exec();
    for (const program of assignedPrograms ?? []) {
      addNormalizedCode(facultyCodes, program.facultyCode);
      addNormalizedCode(majorCodes, program.majorCode);
    }
  }

  if (majorCodes.size > 0 && hasFindMethod(facultyModel)) {
    const majorFaculties = await facultyModel
      .find({ 'majors.code': { $in: Array.from(majorCodes) } })
      .select({ code: 1, majors: 1 })
      .lean()
      .exec();
    for (const major of flattenFacultyMajors(majorFaculties ?? [])) {
      const normalizedMajorCode = major.code?.trim().toUpperCase();
      if (normalizedMajorCode && majorCodes.has(normalizedMajorCode)) {
        addNormalizedCode(facultyCodes, major.facultyCode);
      }
    }
  }

  const departmentNameSet = new Set<string>();
  if (facultyCodes.size > 0 && hasFindMethod(facultyModel)) {
    const facultyDocs = await facultyModel
      .find({ code: { $in: Array.from(facultyCodes) } })
      .select({ name: 1 })
      .lean()
      .exec();
    for (const faculty of facultyDocs ?? []) {
      const trimmedName = faculty.name?.trim();
      if (trimmedName) {
        departmentNameSet.add(trimmedName);
      }
    }
  }

  return {
    departmentNames: Array.from(departmentNameSet),
    facultyCodes: Array.from(facultyCodes),
    majorCodes: Array.from(majorCodes),
  };
}

export function isUserWithinPublicationScope(
  scope: UserOrganizationScope,
  ruleSet: Pick<ScoringRuleSetEntity, 'publicationScope' | 'managingDepartment' | 'majorCode'>,
): boolean {
  const pubScope = ruleSet.publicationScope ?? PublicationScope.DEPARTMENT;
  if (pubScope === PublicationScope.SCHOOL_WIDE) {
    return true;
  }

  const facultySet = buildNormalizedSet(scope.facultyCodes);
  const departmentSet = buildNormalizedSet(scope.departmentNames);
  const majorSet = buildNormalizedSet(scope.majorCodes);
  const targetMajor = normalizeToken(ruleSet.majorCode);

  if (pubScope === PublicationScope.SECTOR) {
    return Boolean(targetMajor) && majorSet.has(targetMajor);
  }
  if (pubScope === PublicationScope.DEPARTMENT) {
    const targetDepartment = normalizeToken(ruleSet.managingDepartment);
    return (
      (Boolean(targetDepartment) &&
        (facultySet.has(targetDepartment) || departmentSet.has(targetDepartment))) ||
      (Boolean(targetMajor) && majorSet.has(targetMajor))
    );
  }
  return false;
}
