import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Model } from 'mongoose';

import type { EvaluationCycleDocument } from '../../achievements/schemas/program-cycle.schema';
import type { AuthUser, RoleCode } from '../../auth/auth.types';
import type { ProgramDocument } from '../../programs/schemas/program.schema';

const CYCLE_MANAGER_ROLES: readonly RoleCode[] = [
  'MAJOR_HEAD',
  'KSTN_PROGRAM_COORDINATOR',
  'FACULTY_LEADERSHIP_REPRESENTATIVE',
  'SYSTEM_ADMINISTRATOR',
];

/** Kiểm tra phân quyền phạm vi đợt/chương trình, tách từ program-cycles.service.ts. */
export class CycleAccess {
  constructor(
    private readonly cycleModel: Model<EvaluationCycleDocument>,
    private readonly programModel: Model<ProgramDocument>,
  ) {}

  canManageCycles(user: AuthUser): boolean {
    return user.roleCodes.some((role) => CYCLE_MANAGER_ROLES.includes(role));
  }

  private isCoordinatorForProgram(
    user: AuthUser,
    program: Pick<ProgramDocument, '_id' | 'majorCode'>,
    allowMajorFallbackWithAssignments = false,
  ): boolean {
    if (!user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      return false;
    }
    const programId = String(program._id);
    if (user.programIds.includes(programId)) {
      return true;
    }
    if (allowMajorFallbackWithAssignments || user.programIds.length === 0) {
      return Boolean(program.majorCode && user.majorCodes.includes(program.majorCode));
    }
    return false;
  }

  canManageProgram(user: AuthUser, program: ProgramDocument): boolean {
    return (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes.includes(program.majorCode)) ||
      (user.roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') &&
        user.facultyCodes.includes(program.facultyCode)) ||
      this.isCoordinatorForProgram(user, program)
    );
  }

  async requireManagedActiveProgram(user: AuthUser, programId: string) {
    const program = await this.programModel.findById(programId).exec();
    if (!program || !this.canManageProgram(user, program)) {
      throw new NotFoundException('Không tìm thấy chương trình trong phạm vi quản lý.');
    }
    if (program.status !== 'ACTIVE') {
      throw new ConflictException('Chương trình phải ở trạng thái hoạt động để mở đợt xét tuyển.');
    }
    return program;
  }

  async requireManagedCycle(user: AuthUser, cycleId: string) {
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle || cycle.deletedAt) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).exec();
    if (!program || !this.canManageProgram(user, program)) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    return cycle;
  }

  async requirePaperCycle(user: AuthUser, cycleId: string) {
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle || cycle.deletedAt) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).exec();
    const hasPaperAccess =
      program &&
      (this.canManageProgram(user, program) ||
        user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
        user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
        (user.roleCodes.includes('FACULTY_ADMINISTRATOR') &&
          user.facultyCodes.includes(program.facultyCode)));
    if (!hasPaperAccess) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    return cycle;
  }

  async requireCycleInReadScope(user: AuthUser, cycleId: string) {
    const cycle = await this.cycleModel.findById(cycleId).exec();
    if (!cycle || cycle.deletedAt) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    const program = await this.programModel.findById(cycle.programId).exec();
    if (!program) {
      throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
    }
    if (
      user.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
      Boolean(user.permissions?.includes('PROPOSAL_APPROVE')) ||
      Boolean(user.permissions?.includes('PROGRAM_APPROVE'))
    ) {
      return cycle;
    }
    if (this.canManageCycles(user)) {
      if (
        !this.canManageProgram(user, program) &&
        !this.isCoordinatorForProgram(user, program, true)
      ) {
        throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
      }
      return cycle;
    }
    if (
      user.facultyCodes.includes(program.facultyCode) &&
      user.roleCodes.some(
        (role) => role === 'FACULTY_ADMINISTRATOR' || role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
      )
    ) {
      return cycle;
    }
    throw new NotFoundException('Không tìm thấy đợt xét tuyển.');
  }
}
