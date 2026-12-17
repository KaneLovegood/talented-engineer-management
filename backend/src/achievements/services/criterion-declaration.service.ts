import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { fromDecimal128 } from '../../scoring/decimal-score.util';
import type { AchievementAttributeField } from '../achievement.types';
import { hasSubmittedSuccessfully } from '../application-workflow';
import type {
  CheckCriterionCompatibilityDto,
  CreateCriterionDeclarationDto,
} from '../dto/criterion-declaration.dto';
import { assertStudent } from '../lib/achievement-utils';
import {
  type CompatibilityEvidence,
  evaluateCriterionCompatibility,
} from '../lib/criterion-achievement-compatibility';
import { areCriterionDeclarationsEquivalent } from '../lib/criterion-declaration-dedup';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  getActiveAchievementFiles,
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import { AchievementTypeService } from './achievement-type.service';
import { AchievementWarehouseService } from './achievement-warehouse.service';
import { ApplicationLockService } from './application-lock.service';
import { ApplicationLookupService } from './application-lookup.service';
import { StudentAchievementService } from './student-achievement.service';

function projectSourceEvidence(
  schema: AchievementAttributeField[],
  evidence: CompatibilityEvidence[],
) {
  const fileFields = schema.filter((field) => field.type === 'file');
  const pooledField =
    fileFields.length === 1 && !evidence.some((file) => file.fieldKey)
      ? fileFields[0].key
      : undefined;
  return evidence.map((file) => ({
    ...file,
    fieldKey: fileFields.some((field) => field.key === file.fieldKey)
      ? file.fieldKey
      : (pooledField ?? '__UNBOUND__'),
  }));
}

@Injectable()
export class CriterionDeclarationService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly achievements: Model<StudentAchievementDocument>,
    @InjectModel(FileEntity.name) private readonly files: Model<FileDocument>,
    @InjectConnection() private readonly connection: Connection,
    private readonly lookups: ApplicationLookupService,
    private readonly locks: ApplicationLockService,
    private readonly types: AchievementTypeService,
    private readonly studentAchievements: StudentAchievementService,
    private readonly warehouse: AchievementWarehouseService,
  ) {}

  async form(user: AuthUser, cycleId: string, code: string) {
    assertStudent(user);
    const { cycle, criterion } = await this.context(user, cycleId, code);
    if (!criterion.achievementTypeId) {
      throw new BadRequestException({
        code: 'CRITERION_NOT_DECLARABLE',
        message: 'Tiêu chí này không nhận thành tích tự khai báo.',
      });
    }
    return {
      cycleId,
      criterionCode: criterion.code,
      criteriaVersionId: cycle.scoringRuleSetVersionId,
      criterion: {
        code: criterion.code,
        name: criterion.name,
        description: criterion.description,
        achievementTypeId: criterion.achievementTypeId,
        inputSchema: criterion.inputSchema ?? [],
        isMandatory: criterion.isMandatory,
        scoring: criterion.scoring,
        maxScore: fromDecimal128(criterion.maxScore),
        weight: fromDecimal128(criterion.weight),
      },
    };
  }

  async check(user: AuthUser, cycleId: string, code: string, dto: CheckCriterionCompatibilityDto) {
    assertStudent(user);
    const { cycle, criterion } = await this.context(user, cycleId, code);
    const { source, evidence, schema } = await this.source(user.id, dto.sourceAchievementId);
    const projected = projectSourceEvidence(criterion.inputSchema ?? [], evidence);
    const result = evaluateCriterionCompatibility(
      criterion,
      { ...source, evidence: projected },
      schema,
    );
    return {
      ...result,
      cycleId,
      criterionCode: criterion.code,
      criteriaVersionId: cycle.scoringRuleSetVersionId,
      sourceAchievementId: source._id,
      prefill: {
        ...result.prefill,
        title: source.title,
        issuer: source.issuer,
        issuedDate: source.issuedDate,
        fileIds: evidence.map((file) => file.fileId),
        fileBindings: Object.fromEntries(
          (criterion.inputSchema ?? [])
            .filter((field) => field.type === 'file')
            .map((field) => [
              field.key,
              projected.filter((file) => file.fieldKey === field.key).map((file) => file.fileId),
            ]),
        ),
      },
    };
  }

  async create(user: AuthUser, cycleId: string, code: string, dto: CreateCriterionDeclarationDto) {
    assertStudent(user);
    if (dto.replaceSourceInWarehouse && !dto.sourceAchievementId) {
      throw new BadRequestException('Vui lòng chọn thành tích trong kho cần ghi đè.');
    }
    // Authorize before opening a transaction; repeat after the serialization gate.
    await this.context(user, cycleId, code);
    const session = await this.connection.startSession();
    const id = uuidv7();
    try {
      await session.withTransaction(async () => {
        await this.locks.lockStudentSubmission(user.id, session);
        const { cycle, criterion, application } = await this.context(user, cycleId, code);
        await this.locks.lockCycleSubmission(
          cycleId,
          {
            hasSubmittedSuccessfully: application ? hasSubmittedSuccessfully(application) : false,
            operation: 'SAVE_DRAFT',
          },
          session,
        );
        // A concurrent cycle-version change must not turn old form data into a new declaration.
        const fresh = await this.context(user, cycleId, code);
        if (
          fresh.cycle.scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId ||
          dto.expectedCriteriaVersionId !== fresh.cycle.scoringRuleSetVersionId
        ) {
          throw new ConflictException({
            code: 'CYCLE_CRITERIA_VERSION_CONFLICT',
            message: 'Biểu mẫu tiêu chí đã thay đổi. Vui lòng tải lại trước khi khai báo.',
          });
        }
        if (!criterion.achievementTypeId) {
          throw new BadRequestException({
            code: 'CRITERION_NOT_DECLARABLE',
            message: 'Tiêu chí này không nhận thành tích tự khai báo.',
          });
        }
        const type = await this.types.requireType(criterion.achievementTypeId);
        const original = dto.sourceAchievementId
          ? await this.source(user.id, dto.sourceAchievementId, session)
          : null;
        const inputSchema = criterion.inputSchema ?? [];
        const projected = projectSourceEvidence(inputSchema, original?.evidence ?? []);
        const suggested = original
          ? evaluateCriterionCompatibility(
              criterion,
              { ...original.source, evidence: projected },
              original.schema,
            ).prefill.attributes
          : {};
        const attributes = dto.attributes ?? suggested;
        // Do not silently discard unexpected fields supplied by a client.
        const allowedKeys = new Set((criterion.inputSchema ?? []).map((field) => field.key));
        if (Object.keys(attributes).some((key) => !allowedKeys.has(key))) {
          throw new BadRequestException({
            code: 'CRITERION_DECLARATION_INVALID',
            message: 'Khai báo chứa trường không thuộc biểu mẫu tiêu chí.',
          });
        }
        const fileIds = dto.fileIds ?? original?.evidence.map((file) => file.fileId) ?? [];
        const evidence = await this.ownedFiles(user.id, fileIds, session);
        const fileBindings =
          dto.fileBindings ??
          (original
            ? Object.fromEntries(
                inputSchema
                  .filter((field) => field.type === 'file')
                  .map((field) => [
                    field.key,
                    projected
                      .filter(
                        (file) => file.fieldKey === field.key && fileIds.includes(file.fileId),
                      )
                      .map((file) => file.fileId),
                  ]),
              )
            : {});
        const fieldByFile = new Map<string, string>();
        for (const [key, ids] of Object.entries(fileBindings)) {
          if (
            !(criterion.inputSchema ?? []).some(
              (field) => field.key === key && field.type === 'file',
            ) ||
            !Array.isArray(ids) ||
            ids.some(
              (fileId) =>
                typeof fileId !== 'string' || !fileIds.includes(fileId) || fieldByFile.has(fileId),
            )
          ) {
            throw new BadRequestException({
              code: 'CRITERION_FILE_BINDINGS_INVALID',
              message: 'Liên kết tệp với câu hỏi không hợp lệ.',
            });
          }
          for (const fileId of ids) {
            fieldByFile.set(fileId, key);
          }
        }
        const bindQuestions =
          dto.fileBindings !== undefined ||
          fieldByFile.size > 0 ||
          (criterion.inputSchema ?? []).filter((field) => field.type === 'file').length > 1;
        const validation = evaluateCriterionCompatibility(
          criterion,
          {
            achievementTypeId: criterion.achievementTypeId,
            attributes,
            numericValue: dto.numericValue ?? null,
            level: dto.level ?? null,
            evidence: evidence.map((file) => ({
              ...file,
              fieldKey: fieldByFile.get(file.fileId) ?? (bindQuestions ? '__UNBOUND__' : undefined),
            })),
          },
          criterion.inputSchema ?? [],
        );
        if (!validation.matches) {
          throw new BadRequestException({
            code: 'CRITERION_DECLARATION_INVALID',
            criterionCode: criterion.code,
            message: 'Thông tin chưa phù hợp với biểu mẫu tiêu chí.',
            issues: validation.issues,
          });
        }
        const rejectedReturnedIds = new Set(
          (
            (application?.attachedAchievements ?? []) as Array<{
              reviewStatus?: string;
              sourceAchievementId?: string;
            }>
          )
            .filter((item) => item.reviewStatus === 'REJECTED' && item.sourceAchievementId)
            .map((item) => String(item.sourceAchievementId)),
        );
        const existingInCriterion =
          typeof this.achievements.find === 'function'
            ? await this.achievements
                .find({
                  studentId: user.id,
                  declarationCycleId: cycleId,
                  declarationCriterionCode: criterion.code,
                  achievementTypeId: criterion.achievementTypeId,
                  status: { $ne: 'REJECTED' },
                })
                .session(session ?? null)
                .lean()
                .exec()
            : [];
        const duplicateExisting = existingInCriterion.find(
          (existing) =>
            !rejectedReturnedIds.has(String(existing._id)) &&
            areCriterionDeclarationsEquivalent(existing, {
              attributes: validation.prefill.attributes,
              fileIds,
              level: dto.level ?? null,
              numericValue: dto.numericValue ?? null,
              textValue: dto.textValue ?? null,
            }),
        );
        if (duplicateExisting) {
          throw new ConflictException({
            code: 'CRITERION_DECLARATION_DUPLICATE',
            existingAchievementId: String(duplicateExisting._id),
            message:
              'Thành tích có nội dung và minh chứng y hệt đã tồn tại trong tiêu chí này. Vui lòng chọn trực tiếp bản khai hiện có.',
          });
        }
        if (original && dto.replaceSourceInWarehouse) {
          const replacement = await this.achievements.updateOne(
            { _id: original.source._id, studentId: user.id, inWarehouse: { $ne: false } },
            { $set: { inWarehouse: false } },
            { session },
          );
          if (replacement.matchedCount !== 1) {
            throw new ConflictException({
              code: 'WAREHOUSE_ACHIEVEMENT_NOT_FOUND',
              message: 'Mục gốc đã thay đổi trong kho. Vui lòng chọn lại.',
            });
          }
        } else if (dto.saveToWarehouse) {
          await this.warehouse.assertCapacity(user.id, session);
        }
        await this.achievements.create(
          [
            {
              _id: id,
              studentId: user.id,
              achievementTypeId: criterion.achievementTypeId,
              title: dto.title?.trim() || original?.source.title || criterion.name,
              issuer: dto.issuer?.trim() || original?.source.issuer || 'Sinh viên khai báo',
              issuedDate: dto.issuedDate
                ? new Date(dto.issuedDate)
                : (original?.source.issuedDate ?? new Date()),
              achievementYear: dto.achievementYear ?? original?.source.achievementYear ?? null,
              numericValue: dto.numericValue ?? null,
              textValue: dto.textValue ?? null,
              level: dto.level ?? null,
              attributes: validation.prefill.attributes,
              attributesSchemaVersion: type.currentSchemaVersion ?? 1,
              status: 'DRAFT',
              inWarehouse: dto.saveToWarehouse === true || dto.replaceSourceInWarehouse === true,
              declarationCycleId: cycleId,
              declarationCriterionCode: criterion.code,
              declarationInputSchema: criterion.inputSchema ?? [],
              files: fileIds.map((fileId, slot) => ({
                _id: uuidv7(),
                fileId,
                documentType: fieldByFile.get(fileId) ?? 'EVIDENCE',
                slot,
                verificationStatus: 'PENDING' as const,
                deletedAt: null,
                createdAt: new Date(),
              })),
              histories: [
                {
                  _id: uuidv7(),
                  actorId: user.id,
                  action: 'CREATE' as const,
                  previousStatus: null,
                  newStatus: 'DRAFT' as const,
                  reason: `Khai báo tiêu chí ${criterion.code} cho đợt ${cycleId}.`,
                  timestamp: new Date(),
                },
              ],
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.studentAchievements.getOwnedResponse(user.id, id);
  }

  private async context(user: AuthUser, cycleId: string, code: string) {
    const cycle = await this.lookups.loadCycleForStudent(user, cycleId, { allowSupplement: true });
    const application = await this.lookups.findCurrentApplication(cycleId, user.id);
    if (application && !this.lookups.isApplicationEditable(application)) {
      throw new ConflictException({
        code: 'APPLICATION_STATUS_CONFLICT',
        message: 'Hồ sơ hiện tại không cho phép khai báo thêm.',
      });
    }
    const profile = await this.lookups.getCycleCriteria(cycle);
    const criterion = profile.find((item) => item.code === code.trim().toUpperCase());
    if (!criterion) {
      throw new NotFoundException({
        code: 'CRITERION_NOT_FOUND',
        message: 'Tiêu chí không thuộc đợt xét tuyển.',
      });
    }
    return { cycle, criterion, application };
  }

  private async source(studentId: string, id: string, session?: ClientSession) {
    const source = await this.achievements
      .findOne({ _id: id, studentId })
      .session(session ?? null)
      .lean()
      .exec();
    if (!source || source.inWarehouse === false) {
      throw new NotFoundException({
        code: 'WAREHOUSE_ACHIEVEMENT_NOT_FOUND',
        message: 'Không tìm thấy thành tích trong kho cá nhân.',
      });
    }
    const links = getActiveAchievementFiles(source);
    const evidence = await this.ownedFiles(
      studentId,
      links.map((link) => link.fileId),
      session,
    );
    const type = await this.types.requireType(source.achievementTypeId);
    const schema =
      source.declarationInputSchema ??
      type.schemas?.find((item) => item.version === source.attributesSchemaVersion)?.fields ??
      type.attributesSchema ??
      [];
    return {
      source,
      evidence: evidence.map((file) => ({
        ...file,
        fieldKey: schema.some(
          (field) =>
            field.type === 'file' &&
            field.key === links.find((link) => link.fileId === file.fileId)?.documentType,
        )
          ? links.find((link) => link.fileId === file.fileId)?.documentType
          : undefined,
      })),
      schema,
    };
  }

  private async ownedFiles(studentId: string, fileIds: string[], session?: ClientSession) {
    if (!fileIds.length) {
      return [];
    }
    if (fileIds.length > 5 || new Set(fileIds).size !== fileIds.length) {
      throw new BadRequestException({
        code: 'CRITERION_FILES_INVALID',
        message: 'Mỗi khai báo nhận tối đa 5 tệp khác nhau.',
      });
    }
    const files = await this.files
      .find({ _id: { $in: fileIds }, uploadedByUserId: studentId, deletedAt: null })
      .session(session ?? null)
      .lean()
      .exec();
    if (files.length !== fileIds.length) {
      throw new NotFoundException({
        code: 'CRITERION_FILES_INVALID',
        message: 'Tệp không tồn tại hoặc không thuộc sinh viên.',
      });
    }
    return files.map((file) => ({
      fileId: file._id,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    }));
  }
}
