import { hash } from 'bcrypt';
import type { ClientSession, Connection, Model } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import { BCRYPT_COST } from '../auth/demo-users.data';
import type { UsersRepository } from '../auth/repositories/users.repository';
import type { AuthUserDocument } from '../auth/schemas/auth-user.schema';
import {
  ConflictDomainError,
  ForbiddenDomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../common/errors/domain.error';
import { ErrorCode } from '../common/errors/error-code';
import type { NotificationStreamService } from '../notifications/services/notification-stream.service';
import type { ProgramsService } from '../programs/programs.service';
import type { ScoringService } from '../scoring/scoring.service';
import type { AddCoordinatorDto } from './dto/add-coordinator.dto';
import type { AssignCoordinatorDelegationDto } from './dto/assign-coordinator-delegation.dto';
import type { ListCoordinatorsQueryDto } from './dto/list-coordinators-query.dto';
import type { CoordinatorDelegationResponse, PaginatedCoordinatorResponse } from './users.service';
import { sanitizeUserRecord } from './users-policy.util';

export interface CoordinatorHelperDeps {
  assertProgramIdsExist: (programIds?: string[], majorCodes?: string[]) => Promise<void>;
  authUserModel: Model<AuthUserDocument>;
  connection: Connection;
  createAudit: (
    actor: AuthUser,
    action: string,
    entityType: string,
    entityId: string,
    details: Record<string, unknown>,
    session: ClientSession,
  ) => Promise<void>;
  hasAllScope: (user: AuthUser, permissionCode: string) => Promise<boolean>;
  notificationStreamService?: NotificationStreamService;
  programsService: ProgramsService;
  scoringService: ScoringService;
  usersRepository: UsersRepository;
}

export async function executeListCoordinators(
  deps: CoordinatorHelperDeps,
  user: AuthUser,
  query?: ListCoordinatorsQueryDto,
): Promise<CoordinatorDelegationResponse[] | PaginatedCoordinatorResponse> {
  const isAllScope = await deps.hasAllScope(user, 'COORDINATOR_READ');

  const filter: Record<string, unknown> = { role: 'KSTN_PROGRAM_COORDINATOR' };
  const andConditions: Array<Record<string, unknown>> = [];

  if (!isAllScope) {
    const orConditions: Array<Record<string, unknown>> = [];
    if (user.majorCodes.length) {
      orConditions.push({ majorCodes: { $in: user.majorCodes } });
    }
    if (user.facultyCodes.length) {
      orConditions.push({ facultyCodes: { $in: user.facultyCodes } });
    }
    if (orConditions.length) {
      andConditions.push({ $or: orConditions });
    }
  }

  if (query?.majorCode?.trim()) {
    andConditions.push({ majorCodes: query.majorCode.trim().toUpperCase() });
  }

  if (query?.search?.trim()) {
    const search = query.search.trim();
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    andConditions.push({
      $or: [{ name: regex }, { institutionalCode: regex }, { institutionalEmail: regex }],
    });
  }

  if (andConditions.length) {
    filter.$and = andConditions;
  }

  const isPaginated = query?.page !== undefined;
  const page = query?.page ?? 1;
  const limit = query?.limit ?? 10;
  const skip = (page - 1) * limit;

  const { coordinators, total } = await deps.usersRepository.findCoordinators(
    filter,
    isPaginated ? { limit, skip } : undefined,
  );

  if (!coordinators.length) {
    if (isPaginated) {
      const totalPages = Math.ceil(total / limit);
      return {
        items: [],
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    }
    return [];
  }

  const coordinatorIds = coordinators.map((c) => c.id);
  const allProgramIds = [...new Set(coordinators.flatMap((c) => c.programIds ?? []))];

  const [programs, delegatedRuleSets] = await Promise.all([
    allProgramIds.length
      ? deps.programsService.findProgramsByIds(allProgramIds)
      : Promise.resolve([] as Array<{ _id: string; code: string; name: string }>),
    deps.scoringService.findActiveRuleSetsForCoordinators(coordinatorIds),
  ]);

  const programById = new Map<string, { code: string; name: string }>();
  for (const p of programs) {
    programById.set(p._id.toString(), { code: p.code, name: p.name || p.code });
  }

  const mapped = coordinators.map((coordinator) => {
    const assignedPrograms = (coordinator.programIds ?? []).map((id) => ({
      code: programById.get(id)?.code ?? id,
      id,
      name: programById.get(id)?.name ?? id,
    }));

    const coordinatorRuleSets = delegatedRuleSets
      .filter((rs) => rs.allowedCoordinatorIds?.includes(coordinator.id))
      .map((rs) => ({
        id: rs._id,
        name: rs.name,
        entryCohortCode: rs.entryCohortCode,
      }));

    return {
      ...sanitizeUserRecord(coordinator),
      assignedPrograms,
      delegatedRuleSets: coordinatorRuleSets,
    };
  });

  if (isPaginated) {
    const totalPages = Math.ceil(total / limit);
    return {
      items: mapped,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  return mapped;
}

export async function executeAssignCoordinatorDelegation(
  deps: CoordinatorHelperDeps,
  user: AuthUser,
  coordinatorId: string,
  dto: AssignCoordinatorDelegationDto,
): Promise<CoordinatorDelegationResponse> {
  const isAllScope = await deps.hasAllScope(user, 'COORDINATOR_UPDATE');

  const coordinator = await deps.usersRepository.findById(coordinatorId);
  if (!coordinator || coordinator.role !== 'KSTN_PROGRAM_COORDINATOR') {
    throw new NotFoundDomainError(
      ErrorCode.USER_NOT_FOUND,
      'Không tìm thấy tài khoản người phụ trách.',
    );
  }

  if (!isAllScope) {
    const inMajor = coordinator.majorCodes?.some((code) => user.majorCodes.includes(code));
    const inFaculty = coordinator.facultyCodes?.some((code) => user.facultyCodes.includes(code));
    if (!inMajor && !inFaculty) {
      throw new ForbiddenDomainError(
        ErrorCode.PERMISSION_DENIED,
        'Người phụ trách này không thuộc phạm vi ngành/khoa do bạn quản lý.',
      );
    }
  }

  let nextProgramIds = coordinator.programIds ?? [];
  if (dto.programIds !== undefined) {
    const normalizedProgramIds = dto.programIds.map((id) => id.trim());
    if (!isAllScope) {
      const programIdsInScope = await deps.programsService.findProgramIdsInScope(
        user.facultyCodes,
        user.majorCodes,
      );
      const allowedProgramIds = new Set(programIdsInScope);

      for (const id of normalizedProgramIds) {
        if (!allowedProgramIds.has(id)) {
          throw new ValidationDomainError(
            ErrorCode.PROGRAM_SCOPE_VIOLATION,
            `Chương trình ${id} không thuộc phạm vi do bạn quản lý.`,
          );
        }
      }

      const outsidePrograms = (coordinator.programIds ?? []).filter(
        (id) => !allowedProgramIds.has(id),
      );
      nextProgramIds = [...new Set([...outsidePrograms, ...normalizedProgramIds])];
    } else {
      await deps.assertProgramIdsExist(normalizedProgramIds);
      nextProgramIds = normalizedProgramIds;
    }
  }

  const session = await deps.connection.startSession();
  try {
    await session.withTransaction(async () => {
      if (dto.programIds !== undefined) {
        await deps.authUserModel.updateOne(
          { _id: coordinatorId },
          { $set: { programIds: nextProgramIds } },
          { session },
        );
      }

      if (dto.scoringRuleSetIds !== undefined) {
        await deps.scoringService.syncCoordinatorRuleSets(
          coordinatorId,
          dto.scoringRuleSetIds,
          user,
          isAllScope,
          session,
        );
      }

      await deps.createAudit(
        user,
        'DELEGATE_COORDINATOR_PERMISSIONS',
        'AuthUser',
        coordinatorId,
        {
          assignedProgramIds: nextProgramIds,
          assignedRuleSetIds: dto.scoringRuleSetIds ?? null,
        },
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  deps.notificationStreamService?.sendEventToUser(coordinatorId, 'permissions.updated', {
    userId: coordinatorId,
    updatedAt: new Date().toISOString(),
  });

  const coordinators = (await executeListCoordinators(
    deps,
    user,
  )) as CoordinatorDelegationResponse[];
  const updated = coordinators.find((c) => c.id === coordinatorId);
  if (!updated) {
    throw new ConflictDomainError(
      ErrorCode.INTERNAL_ERROR,
      'Không thể tải lại thông tin người phụ trách vừa cập nhật.',
    );
  }
  return updated;
}

export async function executeAddCoordinator(
  deps: CoordinatorHelperDeps,
  user: AuthUser,
  dto: AddCoordinatorDto,
): Promise<CoordinatorDelegationResponse> {
  const isAllScope = await deps.hasAllScope(user, 'COORDINATOR_CREATE');
  await deps.assertProgramIdsExist(
    dto.programIds,
    isAllScope ? undefined : user.majorCodes.length ? user.majorCodes : undefined,
  );

  let coordinatorId: string;

  if (dto.userId) {
    const existingUser = await deps.usersRepository.findById(dto.userId);
    if (!existingUser) {
      throw new NotFoundDomainError(
        ErrorCode.USER_NOT_FOUND,
        'Không tìm thấy tài khoản người dùng được chọn.',
      );
    }
    coordinatorId = existingUser.id;
    await deps.authUserModel.updateOne(
      { _id: coordinatorId },
      { $set: { role: 'KSTN_PROGRAM_COORDINATOR' } },
    );
  } else {
    const coordinatorEmail = dto.institutionalEmail?.trim() || dto.email?.trim() || '';
    if (!dto.name?.trim() || !dto.institutionalCode?.trim() || !coordinatorEmail) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Vui lòng cung cấp đầy đủ thông tin: Họ tên, Mã định danh và Email.',
      );
    }
    if (!dto.password?.trim()) {
      throw new ValidationDomainError(
        ErrorCode.VALIDATION_FAILED,
        'Vui lòng đặt mật khẩu khởi tạo riêng cho tài khoản người phụ trách.',
      );
    }
    const existingCode = await deps.usersRepository.findByIdentifier(dto.institutionalCode.trim());
    if (existingCode) {
      throw new ConflictDomainError(
        ErrorCode.USER_ALREADY_EXISTS,
        `Mã định danh hoặc email '${dto.institutionalCode}' đã được sử dụng.`,
      );
    }
    const existingEmail = await deps.usersRepository.findByIdentifier(coordinatorEmail);
    if (existingEmail) {
      throw new ConflictDomainError(
        ErrorCode.USER_ALREADY_EXISTS,
        `Email hoặc mã định danh '${coordinatorEmail}' đã được sử dụng.`,
      );
    }
    const passwordHash = await hash(dto.password.trim(), BCRYPT_COST);
    const createdUser = await deps.usersRepository.createUser({
      institutionalCode: dto.institutionalCode.trim().toUpperCase(),
      institutionalEmail: coordinatorEmail.toLowerCase(),
      name: dto.name.trim(),
      passwordHash,
      role: 'KSTN_PROGRAM_COORDINATOR',
      facultyCodes: dto.facultyCodes ?? (isAllScope ? [] : user.facultyCodes),
      majorCodes: dto.majorCodes ?? (isAllScope ? [] : user.majorCodes),
      programIds: [],
      status: 'ACTIVE',
    });
    coordinatorId = createdUser.id;
  }

  return executeAssignCoordinatorDelegation(deps, user, coordinatorId, {
    programIds: dto.programIds ?? [],
    scoringRuleSetIds: dto.scoringRuleSetIds ?? [],
  });
}

export async function executeRevokeCoordinatorDelegation(
  deps: CoordinatorHelperDeps,
  user: AuthUser,
  coordinatorId: string,
): Promise<{ message: string }> {
  const isAllScope = await deps.hasAllScope(user, 'COORDINATOR_DELETE');

  const coordinator = await deps.usersRepository.findById(coordinatorId);
  if (!coordinator) {
    throw new NotFoundDomainError(
      ErrorCode.USER_NOT_FOUND,
      'Không tìm thấy tài khoản người phụ trách.',
    );
  }

  if (!isAllScope) {
    const inMajor = coordinator.majorCodes?.some((code) => user.majorCodes.includes(code));
    const inFaculty = coordinator.facultyCodes?.some((code) => user.facultyCodes.includes(code));
    if (!inMajor && !inFaculty) {
      throw new ForbiddenDomainError(
        ErrorCode.PERMISSION_DENIED,
        'Người phụ trách này không thuộc phạm vi ngành/khoa do bạn quản lý.',
      );
    }
  }

  const session = await deps.connection.startSession();
  try {
    await session.withTransaction(async () => {
      await deps.authUserModel.updateOne(
        { _id: coordinatorId },
        { $set: { programIds: [] } },
        { session },
      );

      await deps.scoringService.removeCoordinatorFromAllRuleSets(coordinatorId, session);

      await deps.createAudit(
        user,
        'REVOKE_COORDINATOR_DELEGATION',
        'AuthUser',
        coordinatorId,
        { previousProgramIds: coordinator.programIds },
        session,
      );
    });
  } finally {
    await session.endSession();
  }

  deps.notificationStreamService?.sendEventToUser(coordinatorId, 'permissions.updated', {
    userId: coordinatorId,
    updatedAt: new Date().toISOString(),
  });

  return { message: `Đã hủy phân công người phụ trách ${coordinator.name} thành công.` };
}
