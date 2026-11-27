import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { type FacultyDocument, flattenFacultyMajors } from '../../programs/schemas/faculty.schema';
import type { CreateRuleSetDto } from '../dto/create-rule-set.dto';
import { PublicationScope, type ScoringRuleSetDocument } from '../schemas/scoring-set.schema';
import type {
  EmbeddedEvaluationCriterion,
  ScoringRuleSetVersionDocument,
  VersionCriterionRecord,
} from '../schemas/scoring-set-version.schema';
import type { ScoringAccess } from './scoring-access';
import type { ScoringAccessScope } from './scoring-access-scope';

/** Phạm vi nguồn tái sử dụng + metadata công bố, tách từ scoring.service.ts. */
export class ScoringReusableScope {
  constructor(
    private readonly ruleSetModel: Model<ScoringRuleSetDocument>,
    private readonly versionModel: Model<ScoringRuleSetVersionDocument>,
    private readonly facultyModel: Model<FacultyDocument>,
    private readonly access: ScoringAccess,
    private readonly accessScope: ScoringAccessScope,
  ) {}

  async requireReusableSourceVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    this.access.assertCriteriaManager(user);
    const version = await this.versionModel.findById(versionId).exec();
    if (!version) {
      throw new NotFoundException('Không tìm thấy phiên bản tiêu chí nguồn.');
    }
    const ruleSet = await this.ruleSetModel
      .findOne({ _id: version.scoringRuleSetId, deletedAt: null })
      .exec();
    if (!ruleSet || version.status === 'ARCHIVED') {
      throw new NotFoundException('Bộ tiêu chí nguồn không còn khả dụng.');
    }
    if (ruleSet.isSystemTemplate) {
      if (version.status !== 'PUBLISHED' && !user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
        throw new ConflictException('Chỉ có thể dùng phiên bản mẫu hệ thống đã công bố.');
      }
      return version;
    }
    const visibleRuleSet = await this.accessScope.requireVisibleRuleSet(user, ruleSet._id);
    if (
      !(await this.accessScope.isRuleSetManageableByUser(user, visibleRuleSet)) &&
      version.status !== 'PUBLISHED'
    ) {
      throw new NotFoundException('Không tìm thấy phiên bản tiêu chí nguồn trong phạm vi của bạn.');
    }
    return version;
  }

  async requireReusableDiscoveryVersion(
    user: AuthUser,
    versionId: string,
  ): Promise<ScoringRuleSetVersionDocument> {
    const version = await this.requireReusableSourceVersion(user, versionId);
    const source = await this.requireReusableSource(user, version.scoringRuleSetId);
    if (source.isSystemTemplate) {
      const latestVersion = await this.versionModel
        .findOne({
          scoringRuleSetId: source._id,
          status: user.roleCodes.includes('SYSTEM_ADMINISTRATOR')
            ? { $ne: 'ARCHIVED' }
            : 'PUBLISHED',
        })
        .sort({ versionNumber: -1 })
        .exec();
      if (!latestVersion || latestVersion._id !== versionId) {
        throw new NotFoundException('Phiên bản mẫu hệ thống không còn khả dụng.');
      }
    }
    return version;
  }

  async requireReusableSource(user: AuthUser, sourceId: string): Promise<ScoringRuleSetDocument> {
    const source = await this.ruleSetModel.findOne({ _id: sourceId, deletedAt: null }).exec();
    if (!source) {
      throw new NotFoundException('Không tìm thấy bộ tiêu chí nguồn.');
    }
    if (!source.isSystemTemplate) {
      const visibleSource = await this.accessScope.requireVisibleRuleSet(user, sourceId);
      if (visibleSource.isSystemTemplate) {
        throw new NotFoundException('Không tìm thấy bộ tiêu chí nguồn.');
      }
      return visibleSource;
    }
    return source;
  }

  async requireOwnedCriterion(user: AuthUser, id: string): Promise<VersionCriterionRecord> {
    const version = await this.versionModel.findOne({ 'criteria._id': id }).exec();
    const criterion = version?.criteria?.find((item) => item._id === id);
    if (!version || !criterion) {
      throw new NotFoundException('Không tìm thấy tiêu chí.');
    }
    await this.accessScope.requireOwnedVersion(user, version._id);
    const plainCriterion =
      typeof (criterion as { toObject?: () => unknown }).toObject === 'function'
        ? (criterion as unknown as { toObject: () => EmbeddedEvaluationCriterion }).toObject()
        : criterion;
    return {
      ...plainCriterion,
      scoringRuleSetVersionId: version._id,
    };
  }

  criterionDefinitionScopeFilter(user: AuthUser): Record<string, unknown> {
    return {
      $or: [
        { createdByUserId: user.id },
        { publicationScope: PublicationScope.SCHOOL_WIDE },
        { publicationScope: PublicationScope.SECTOR, majorCode: { $in: user.majorCodes } },
        { publicationScope: PublicationScope.DEPARTMENT, facultyCode: { $in: user.facultyCodes } },
      ],
    };
  }

  async resolvePublicationMetadata(
    user: AuthUser,
    dto: CreateRuleSetDto,
  ): Promise<{
    publicationScope: PublicationScope;
    managingDepartment?: string;
    majorName?: string;
    majorCode?: string;
  }> {
    const publicationScope = dto.publicationScope ?? PublicationScope.DEPARTMENT;
    const [userScope, faculties] = await Promise.all([
      this.accessScope.getUserOrganizationScope(user),
      this.facultyModel.find({ isActive: true }).lean().exec(),
    ]);
    const majors = flattenFacultyMajors(faculties).filter((item) => item.isActive);
    const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const requestedDepartment = dto.managingDepartment?.trim();
    let faculty = requestedDepartment
      ? faculties.find((item) =>
          [item.code, item.name].some(
            (value) =>
              value.localeCompare(requestedDepartment, 'vi', { sensitivity: 'accent' }) === 0,
          ),
        )
      : undefined;

    if (!faculty && !requestedDepartment && userScope.facultyCodes.length === 1) {
      faculty = faculties.find((item) => item.code === userScope.facultyCodes[0]);
    }
    if (requestedDepartment && !faculty) {
      throw new BadRequestException('Khoa/viện chủ quản không tồn tại hoặc đã ngừng hoạt động.');
    }
    if (publicationScope !== PublicationScope.SCHOOL_WIDE && !faculty) {
      throw new BadRequestException(
        'Phạm vi ngành hoặc khoa yêu cầu một khoa/viện chủ quản hợp lệ.',
      );
    }
    if (faculty && !isSystemAdministrator && !userScope.facultyCodes.includes(faculty.code)) {
      throw new ForbiddenException(
        'Bạn không được tạo bộ tiêu chí ngoài khoa/viện được phân công.',
      );
    }

    const requestedMajorCode = dto.majorCode?.trim().toUpperCase();
    const requestedMajorName = dto.majorName?.trim();
    const facultyMajors = faculty
      ? majors.filter((item) => item.facultyCode === faculty.code)
      : majors;
    let major =
      requestedMajorCode || requestedMajorName
        ? facultyMajors.find(
            (item) =>
              (!requestedMajorCode || item.code === requestedMajorCode) &&
              (!requestedMajorName ||
                item.name.localeCompare(requestedMajorName, 'vi', { sensitivity: 'accent' }) === 0),
          )
        : undefined;

    if (!major && !requestedMajorCode && !requestedMajorName) {
      const assignedMajors = facultyMajors.filter((item) =>
        userScope.majorCodes.includes(item.code),
      );
      if (assignedMajors.length === 1) {
        major = assignedMajors[0];
      }
    }
    if ((requestedMajorCode || requestedMajorName) && !major) {
      throw new BadRequestException('Ngành áp dụng không tồn tại trong khoa/viện chủ quản.');
    }
    if (publicationScope === PublicationScope.SECTOR && !major) {
      throw new BadRequestException('Phạm vi ngành yêu cầu một ngành áp dụng hợp lệ.');
    }
    if (major && !isSystemAdministrator && !userScope.majorCodes.includes(major.code)) {
      throw new ForbiddenException(
        'Bạn không được tạo bộ tiêu chí ngoài ngành hoặc chương trình được phân công.',
      );
    }

    return {
      publicationScope,
      managingDepartment: faculty?.name,
      majorName: major?.name,
      majorCode: major?.code,
    };
  }
}
