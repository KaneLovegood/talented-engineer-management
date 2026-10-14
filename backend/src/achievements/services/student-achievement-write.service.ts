import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { type ClientSession, Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import type { AchievementSourceFlow, StudentAchievementResponse } from '../achievement.types';
import { CreateAchievementDto } from '../dto/create-achievement.dto';
import { UpdateAchievementDto } from '../dto/update-achievement.dto';
import { assertStudent } from '../lib/achievement-utils';
import {
  type AchievementFileDocument,
  AchievementFileEntity,
} from '../schemas/achievement-file.schema';
import {
  type AchievementHistoryDocument,
  AchievementHistoryEntity,
} from '../schemas/achievement-history.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  type StudentAchievementDocument,
  StudentAchievementEntity,
} from '../schemas/student-achievement.schema';
import { AchievementAttributesValidatorService } from './achievement-attributes-validator.service';
import { AchievementEditPolicyService } from './achievement-edit-policy.service';
import { AchievementFileStorageService } from './achievement-file-storage.service';
import { AchievementTypeService } from './achievement-type.service';
import { StudentAchievementService } from './student-achievement.service';

/**
 * Ghi thành tích của sinh viên: khai báo, nộp trực tiếp kèm minh chứng,
 * cập nhật, xóa nháp và nộp duyệt. Đọc lại bản mới nhất qua
 * StudentAchievementService. Được AchievementsService (facade) khởi tạo nội
 * bộ và ủy quyền toàn bộ API ghi thành tích sinh viên.
 */
@Injectable()
export class StudentAchievementWriteService {
  constructor(
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(AchievementHistoryEntity.name)
    private readonly achievementHistoryModel: Model<AchievementHistoryDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    private readonly connection: Connection,
    private readonly attributesValidator: AchievementAttributesValidatorService,
    private readonly editPolicy: AchievementEditPolicyService,
    private readonly achievementTypes: AchievementTypeService,
    private readonly studentAchievements: StudentAchievementService,
    private readonly fileStorage: AchievementFileStorageService,
  ) {}

  async create(user: AuthUser, dto: CreateAchievementDto): Promise<StudentAchievementResponse> {
    assertStudent(user);
    const type = await this.achievementTypes.requireType(dto.achievementTypeId);
    const schemaVersion = type.currentSchemaVersion ?? 1;
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, schemaVersion),
      dto.attributes ?? {},
    );

    const achievementId = uuidv7();
    const attrs = dto.attributes ?? {};
    const resolvedTitle =
      dto.title?.trim() ||
      (attrs.publicationName as string)?.trim() ||
      (attrs.title as string)?.trim() ||
      (attrs.certificateCode ? `${type.name} - ${attrs.certificateCode}` : '') ||
      type.name;
    const resolvedIssuer =
      dto.issuer?.trim() ||
      (attrs.issuer as string)?.trim() ||
      (attrs.organization as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      type.name ||
      'Chưa cập nhật';
    const resolvedIssuedDate = dto.issuedDate
      ? new Date(dto.issuedDate)
      : attrs.issuedDate
        ? new Date(attrs.issuedDate as string)
        : attrs.expiryDate
          ? new Date(attrs.expiryDate as string)
          : new Date();
    const resolvedNumeric =
      dto.numericValue ??
      (typeof attrs.score === 'number'
        ? attrs.score
        : typeof attrs.numericValue === 'number'
          ? attrs.numericValue
          : typeof attrs.SCORE_AVG_4 === 'number'
            ? attrs.SCORE_AVG_4
            : typeof attrs.gpa === 'number'
              ? attrs.gpa
              : typeof attrs.gradePointAverage === 'number'
                ? attrs.gradePointAverage
                : typeof attrs.conductScore === 'number'
                  ? attrs.conductScore
                  : typeof attrs.semesterAverage === 'number'
                    ? attrs.semesterAverage
                    : null);
    const resolvedText =
      dto.textValue?.trim() ||
      (attrs.textValue as string)?.trim() ||
      (attrs.academicClassification as string)?.trim() ||
      (attrs.conductClassification as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;
    const resolvedLevel =
      dto.level?.trim() ||
      (attrs.level as string)?.trim() ||
      (attrs.certificateLevel as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              studentId: user.id,
              achievementTypeId: type._id,
              title: resolvedTitle,
              issuer: resolvedIssuer,
              issuedDate: resolvedIssuedDate,
              numericValue: resolvedNumeric,
              textValue: resolvedText,
              level: resolvedLevel,
              attributes: attrs,
              attributesSchemaVersion: schemaVersion,
              status: 'DRAFT',
            },
          ],
          { session },
        );
        await this.achievementHistoryModel.create(
          [
            {
              achievementId,
              actorId: user.id,
              action: 'CREATE',
              previousStatus: null,
              newStatus: 'DRAFT',
              reason: null,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.studentAchievements.getOwnedResponse(user.id, achievementId);
  }

  async createSubmitted(
    user: AuthUser,
    dto: CreateAchievementDto,
    options: {
      attachmentId: string;
      sourceFlow?: AchievementSourceFlow;
      aiJobId?: string | null;
    },
  ): Promise<StudentAchievementResponse> {
    assertStudent(user);

    const [type, attachment] = await Promise.all([
      this.achievementTypes.requireType(dto.achievementTypeId),
      this.fileModel
        .findOne({
          _id: options.attachmentId,
          deletedAt: null,
          uploadedByUserId: user.id,
        })
        .lean()
        .exec(),
    ]);
    if (!attachment) {
      throw new NotFoundException({
        code: 'ATTACHMENT_NOT_FOUND',
        message: 'Không tìm thấy tệp minh chứng đã tải lên.',
      });
    }
    const schemaVersion = type.currentSchemaVersion ?? 1;
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, schemaVersion),
      dto.attributes ?? {},
    );

    const achievementId = uuidv7();
    const submittedAt = new Date();
    const attrs = dto.attributes ?? {};
    const resolvedTitle =
      dto.title?.trim() ||
      (attrs.publicationName as string)?.trim() ||
      (attrs.title as string)?.trim() ||
      (attrs.certificateCode ? `${type.name} - ${attrs.certificateCode}` : '') ||
      type.name;
    const resolvedIssuer =
      dto.issuer?.trim() ||
      (attrs.issuer as string)?.trim() ||
      (attrs.organization as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      type.name ||
      'Chưa cập nhật';
    const resolvedIssuedDate = dto.issuedDate
      ? new Date(dto.issuedDate)
      : attrs.issuedDate
        ? new Date(attrs.issuedDate as string)
        : attrs.expiryDate
          ? new Date(attrs.expiryDate as string)
          : new Date();
    const resolvedNumeric =
      dto.numericValue ??
      (typeof attrs.score === 'number'
        ? attrs.score
        : typeof attrs.numericValue === 'number'
          ? attrs.numericValue
          : typeof attrs.SCORE_AVG_4 === 'number'
            ? attrs.SCORE_AVG_4
            : typeof attrs.gpa === 'number'
              ? attrs.gpa
              : typeof attrs.gradePointAverage === 'number'
                ? attrs.gradePointAverage
                : typeof attrs.conductScore === 'number'
                  ? attrs.conductScore
                  : typeof attrs.semesterAverage === 'number'
                    ? attrs.semesterAverage
                    : null);
    const resolvedText =
      dto.textValue?.trim() ||
      (attrs.textValue as string)?.trim() ||
      (attrs.academicClassification as string)?.trim() ||
      (attrs.conductClassification as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;
    const resolvedLevel =
      dto.level?.trim() ||
      (attrs.level as string)?.trim() ||
      (attrs.certificateLevel as string)?.trim() ||
      (attrs.competitionScope as string)?.trim() ||
      (attrs.publicationScope as string)?.trim() ||
      (attrs.awardRank as string)?.trim() ||
      null;

    const session: ClientSession = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              achievementTypeId: type._id,
              attributes: attrs,
              attributesSchemaVersion: schemaVersion,
              issuedDate: resolvedIssuedDate,
              achievementYear: dto.achievementYear ?? 1,
              issuer: resolvedIssuer,
              level: resolvedLevel,
              numericValue: resolvedNumeric,
              sourceFlow: 'MANUAL',
              status: 'PENDING',
              studentId: user.id,
              submittedAt,
              textValue: resolvedText,
              title: resolvedTitle,
            },
          ],
          { session },
        );
        await this.achievementFileModel.create(
          [
            {
              _id: uuidv7(),
              achievementId,
              documentType: 'Minh chứng thành tích',
              fileId: attachment._id,
              slot: 0,
              verificationStatus: 'PENDING',
            },
          ],
          { session },
        );
        await this.achievementHistoryModel.create(
          [
            {
              achievementId,
              actorId: user.id,
              action: 'CREATE',
              newStatus: 'PENDING',
              previousStatus: null,
              reason: 'Sinh viên khai báo và nộp trực tiếp.',
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.studentAchievements.getOwnedResponse(user.id, achievementId);
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const type = await this.achievementTypes.requireType(
      dto.achievementTypeId ?? current.achievementTypeId,
    );
    const attributes = dto.attributes ?? current.attributes;
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, current.attributesSchemaVersion ?? 1),
      attributes,
    );

    const update: Record<string, unknown> = {
      achievementTypeId: type._id,
      attributes,
    };
    if (dto.title !== undefined) {
      update.title = dto.title.trim();
    }
    if (dto.issuer !== undefined) {
      update.issuer = dto.issuer.trim();
    }
    if (dto.issuedDate !== undefined) {
      update.issuedDate = new Date(dto.issuedDate);
    }
    if (dto.numericValue !== undefined) {
      update.numericValue = dto.numericValue;
    }
    if (dto.textValue !== undefined) {
      update.textValue = dto.textValue.trim() || null;
    }
    if (dto.level !== undefined) {
      update.level = dto.level.trim() || null;
    }
    if (dto.achievementYear !== undefined) {
      update.achievementYear = dto.achievementYear;
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievements.assertAchievementLinkedApplicationsWritable(id, session);
        await this.studentAchievementModel.updateOne({ _id: id }, { $set: update }, { session });
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'UPDATE',
              previousStatus: current.status,
              newStatus: current.status,
              reason: 'Sinh viên cập nhật thông tin thành tích.',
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

  async remove(user: AuthUser, id: string): Promise<null> {
    assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const links = await this.achievementFileModel.find({ achievementId: id }).lean().exec();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievements.assertAchievementLinkedApplicationsWritable(id, session);
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'DELETE',
              previousStatus: current.status,
              newStatus: null,
              reason: 'Sinh viên xóa bản nháp.',
            },
          ],
          { session },
        );
        await this.achievementFileModel.deleteMany({ achievementId: id }, { session });
        await this.studentAchievementModel.deleteOne({ _id: id }, { session });
      });
    } finally {
      await session.endSession();
    }
    await Promise.all(links.map((link) => this.fileStorage.removeUnreferencedFile(link.fileId)));
    return null;
  }

  async submit(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    assertStudent(user);
    const current = await this.editPolicy.assertAchievementEditable(id, user.id);
    const type = await this.achievementTypes.requireType(current.achievementTypeId);
    this.attributesValidator.validate(
      this.attributesValidator.schemaFor(type, current.attributesSchemaVersion ?? 1),
      current.attributes,
    );
    const evidenceCount = await this.achievementFileModel.countDocuments({
      achievementId: id,
      deletedAt: null,
    });
    if (evidenceCount === 0) {
      throw new BadRequestException('Vui lòng tải lên ít nhất một tệp minh chứng trước khi nộp.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievements.assertAchievementLinkedApplicationsWritable(id, session);
        const result = await this.studentAchievementModel.updateOne(
          { _id: id, studentId: user.id, status: current.status },
          { $set: { status: 'PENDING', reviewerComment: null, submittedAt: new Date() } },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw new ConflictException('Thành tích vừa được thay đổi. Vui lòng tải lại dữ liệu.');
        }
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'SUBMIT',
              previousStatus: current.status,
              newStatus: 'PENDING',
              reason: null,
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
}
