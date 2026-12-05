import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, QueryFilter } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser, RoleCode } from '../auth/auth.types';
import {
  type FacultyDocument,
  FacultyEntity,
  flattenFacultyMajors,
} from '../programs/schemas/faculty.schema';
import { type ProgramDocument, ProgramEntity } from '../programs/schemas/program.schema';
import {
  CopyTemplateLibraryDto,
  CreateTemplateLibraryDto,
  UpdateTemplateLibraryDto,
} from './dto/template-library.dto';
import {
  type TemplateLibraryDocument,
  TemplateLibraryEntity,
  type TemplatePublicationScope,
} from './schemas/template-library.schema';

interface ScopeInput {
  facultyCode?: string | null;
  majorCode?: string | null;
  publicationScope: CreateTemplateLibraryDto['publicationScope'];
}

@Injectable()
export class TemplateLibraryService {
  constructor(
    @InjectModel(TemplateLibraryEntity.name)
    private readonly templateModel: Model<TemplateLibraryDocument>,
    @InjectModel(FacultyEntity.name) private readonly facultyModel: Model<FacultyDocument>,
    @Optional()
    @InjectModel(ProgramEntity.name)
    private readonly programModel?: Model<ProgramDocument>,
  ) {}

  async list(user: AuthUser, includeArchived = false) {
    const filter: QueryFilter<TemplateLibraryEntity> = await this.visibleFilter(user);
    if (!includeArchived) {
      filter.isActive = true;
    }

    const templates = await this.templateModel
      .find(filter)
      .sort({ updatedAt: -1, name: 1 })
      .lean()
      .exec();
    return templates.map((item) => this.toResponse(item));
  }

  async create(user: AuthUser, dto: CreateTemplateLibraryDto) {
    const scope = this.validateScope(dto);
    this.assertCanManageScope(user, scope);
    const created = await this.templateModel.create({
      _id: uuidv7(),
      templateType: dto.templateType,
      name: dto.name.trim(),
      description: dto.description?.trim() ?? '',
      ...scope,
      ownerId: user.id,
      sourceTemplateId: null,
      isActive: true,
      content: structuredClone(dto.content),
    });
    return this.toResponse(created.toObject());
  }

  async copy(user: AuthUser, sourceId: string, dto: CopyTemplateLibraryDto) {
    const visibleFilter = await this.visibleFilter(user);
    const source = await this.templateModel
      .findOne({ _id: sourceId, isActive: true, ...visibleFilter })
      .lean()
      .exec();
    if (!source) {
      throw new NotFoundException('Không tìm thấy mẫu trong phạm vi bạn được phép xem.');
    }

    const scope = this.validateScope(dto);
    this.assertCanManageScope(user, scope);
    const created = await this.templateModel.create({
      _id: uuidv7(),
      templateType: source.templateType,
      name: dto.name.trim(),
      description: source.description,
      ...scope,
      ownerId: user.id,
      sourceTemplateId: source._id,
      isActive: true,
      content: structuredClone(source.content),
    });
    return this.toResponse(created.toObject());
  }

  async update(user: AuthUser, id: string, dto: UpdateTemplateLibraryDto) {
    const template = await this.getManageableTemplate(user, id);
    const update = {
      ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
      ...(dto.description === undefined ? {} : { description: dto.description.trim() }),
      ...(dto.content === undefined ? {} : { content: structuredClone(dto.content) }),
      ...(dto.isActive === undefined ? {} : { isActive: dto.isActive }),
    };
    Object.assign(template, update);
    await template.save();
    return this.toResponse(template.toObject());
  }

  async setActive(user: AuthUser, id: string, isActive: boolean) {
    return this.update(user, id, { isActive });
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    if (!this.isSystemAdmin(user)) {
      throw new ForbiddenException('Chỉ quản trị viên hệ thống mới được xóa vĩnh viễn mẫu.');
    }
    const deleted = await this.templateModel.findByIdAndDelete(id).lean().exec();
    if (!deleted) {
      throw new NotFoundException('Không tìm thấy mẫu.');
    }
    await this.templateModel
      .updateMany({ sourceTemplateId: id }, { $set: { sourceTemplateId: null } })
      .exec();
  }

  private async getManageableTemplate(user: AuthUser, id: string) {
    const template = await this.templateModel.findById(id).exec();
    if (!template) {
      throw new NotFoundException('Không tìm thấy mẫu.');
    }
    this.assertCanManageScope(user, {
      publicationScope: template.publicationScope,
      facultyCode: template.facultyCode ?? undefined,
      majorCode: template.majorCode ?? undefined,
    });
    return template;
  }

  private async visibleFilter(user: AuthUser): Promise<QueryFilter<TemplateLibraryEntity>> {
    if (this.isSystemAdmin(user)) {
      return {};
    }
    const facultyCodes = new Set(
      (user.facultyCodes ?? []).map((code) => code.trim().toUpperCase()).filter(Boolean),
    );
    const majorCodes = new Set(
      (user.majorCodes ?? []).map((code) => code.trim().toUpperCase()).filter(Boolean),
    );
    if (user.programIds?.length && typeof this.programModel?.find === 'function') {
      const assignedPrograms = await this.programModel
        .find({ _id: { $in: user.programIds } })
        .select({ facultyCode: 1, majorCode: 1 })
        .lean()
        .exec();
      for (const program of assignedPrograms ?? []) {
        if (program.facultyCode) {
          facultyCodes.add(program.facultyCode.trim().toUpperCase());
        }
        if (program.majorCode) {
          majorCodes.add(program.majorCode.trim().toUpperCase());
        }
      }
    }
    if (majorCodes.size) {
      const matchingFaculties = await this.facultyModel
        .find({ 'majors.code': { $in: [...majorCodes] } })
        .select({ code: 1, majors: 1 })
        .lean()
        .exec();
      for (const major of flattenFacultyMajors(matchingFaculties ?? [])) {
        if (majorCodes.has(major.code)) {
          facultyCodes.add(major.facultyCode);
        }
      }
    }
    const facultyList = [...facultyCodes];
    const majorList = [...majorCodes];
    return {
      $or: [
        { publicationScope: 'SCHOOL_WIDE' },
        { ownerId: user.id },
        ...(facultyList.length
          ? [{ publicationScope: 'DEPARTMENT' as const, facultyCode: { $in: facultyList } }]
          : []),
        ...(majorList.length
          ? [{ publicationScope: 'SECTOR' as const, majorCode: { $in: majorList } }]
          : []),
      ],
    };
  }

  private validateScope(input: ScopeInput) {
    const facultyCode = input.facultyCode?.trim().toUpperCase() || undefined;
    const majorCode = input.majorCode?.trim().toUpperCase() || undefined;
    if (input.publicationScope === 'DEPARTMENT' && !facultyCode) {
      throw new UnprocessableEntityException('Mẫu phạm vi khoa cần có mã khoa.');
    }
    if (input.publicationScope === 'SECTOR' && !majorCode) {
      throw new UnprocessableEntityException('Mẫu phạm vi ngành cần có mã ngành.');
    }
    return {
      publicationScope: input.publicationScope,
      facultyCode: input.publicationScope === 'DEPARTMENT' ? facultyCode : null,
      majorCode: input.publicationScope === 'SECTOR' ? majorCode : null,
    };
  }

  private assertCanManageScope(user: AuthUser, scope: ScopeInput) {
    if (this.isSystemAdmin(user)) {
      return;
    }
    const roles = new Set<RoleCode>(user.roleCodes);
    const canManageSchool =
      scope.publicationScope === 'SCHOOL_WIDE' &&
      (roles.has('SCHOOL_LEADERSHIP') || roles.has('ACADEMIC_AFFAIRS_REPRESENTATIVE'));
    const canManageFaculty =
      scope.publicationScope === 'DEPARTMENT' &&
      (roles.has('FACULTY_ADMINISTRATOR') || roles.has('FACULTY_LEADERSHIP_REPRESENTATIVE'));
    const canManageMajor =
      scope.publicationScope === 'SECTOR' &&
      (roles.has('MAJOR_HEAD') || roles.has('KSTN_PROGRAM_COORDINATOR')) &&
      Boolean(scope.majorCode && user.majorCodes.includes(scope.majorCode.toUpperCase()));
    const inFacultyScope =
      scope.publicationScope === 'DEPARTMENT' &&
      Boolean(scope.facultyCode && user.facultyCodes.includes(scope.facultyCode.toUpperCase()));

    if (!(canManageSchool || (canManageFaculty && inFacultyScope) || canManageMajor)) {
      throw new ForbiddenException('Bạn không được quản lý mẫu ở phạm vi đã chọn.');
    }
  }

  private isSystemAdmin(user: AuthUser) {
    return user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  }

  private toResponse(item: TemplateLibraryEntity) {
    return {
      id: item._id,
      templateType: item.templateType,
      name: item.name,
      description: item.description,
      publicationScope: item.publicationScope as TemplatePublicationScope,
      facultyCode: item.facultyCode ?? null,
      majorCode: item.majorCode ?? null,
      ownerId: item.ownerId,
      sourceTemplateId: item.sourceTemplateId ?? null,
      isActive: item.isActive,
      content: item.content ?? {},
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    };
  }
}
