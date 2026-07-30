import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import {
  copyFile,
  mkdir,
  open,
  rename,
  unlink,
} from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import type { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../auth/auth.types';
import type {
  AchievementAttributeField,
  AchievementEvidenceResponse,
  AchievementTypeResponse,
  StudentAchievementResponse,
} from './achievement.types';
import { CreateAchievementDto } from './dto/create-achievement.dto';
import { UpdateAchievementDto } from './dto/update-achievement.dto';
import {
  AchievementFileEntity,
  type AchievementFileDocument,
} from './schemas/achievement-file.schema';
import {
  AchievementHistoryEntity,
  type AchievementHistoryDocument,
} from './schemas/achievement-history.schema';
import {
  AchievementTypeEntity,
  type AchievementTypeDocument,
} from './schemas/achievement-type.schema';
import { FileEntity, type FileDocument } from './schemas/file.schema';
import {
  StudentAchievementEntity,
  type StudentAchievementDocument,
} from './schemas/student-achievement.schema';

const DEFAULT_ACHIEVEMENT_TYPES: Array<{
  code: string;
  name: string;
  description: string;
  attributesSchema: AchievementAttributeField[];
}> = [
  {
    code: 'RESEARCH_PUBLICATION',
    name: 'Bài báo khoa học',
    description: 'Công bố khoa học trên tạp chí hoặc hội nghị.',
    attributesSchema: [
      { key: 'publicationName', label: 'Tên tạp chí / hội nghị', required: true, type: 'text' },
      {
        key: 'publicationScope',
        label: 'Phạm vi công bố',
        options: ['Trong nước', 'Quốc tế', 'Scopus Q1/Q2'],
        required: true,
        type: 'select',
      },
      { key: 'doi', label: 'DOI hoặc đường dẫn công bố', type: 'text' },
    ],
  },
  {
    code: 'ACADEMIC_AWARD',
    name: 'Giải thưởng học thuật',
    description: 'Giải thưởng từ cuộc thi học thuật, nghiên cứu hoặc đổi mới sáng tạo.',
    attributesSchema: [
      {
        key: 'awardRank',
        label: 'Hạng giải',
        options: ['Nhất', 'Nhì', 'Ba', 'Khuyến khích', 'Khác'],
        required: true,
        type: 'select',
      },
      {
        key: 'competitionScope',
        label: 'Cấp tổ chức',
        options: ['Trường', 'Thành phố', 'Quốc gia', 'Quốc tế'],
        required: true,
        type: 'select',
      },
    ],
  },
  {
    code: 'CERTIFICATE',
    name: 'Chứng chỉ chuyên môn',
    description: 'Chứng chỉ ngoại ngữ, công nghệ hoặc chuyên môn còn giá trị.',
    attributesSchema: [
      { key: 'certificateCode', label: 'Mã chứng chỉ', type: 'text' },
      { key: 'expiryDate', label: 'Ngày hết hạn', type: 'date' },
    ],
  },
];

interface UploadedFile {
  path: string;
  originalname: string;
  size: number;
}

@Injectable()
export class AchievementsService implements OnModuleInit {
  private readonly uploadDirectory: string;

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(AchievementTypeEntity.name)
    private readonly achievementTypeModel: Model<AchievementTypeDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(AchievementFileEntity.name)
    private readonly achievementFileModel: Model<AchievementFileDocument>,
    @InjectModel(AchievementHistoryEntity.name)
    private readonly achievementHistoryModel: Model<AchievementHistoryDocument>,
    configService: ConfigService,
  ) {
    this.uploadDirectory = configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ?? join(process.cwd(), 'uploads', 'achievements');
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.uploadDirectory, { recursive: true });
    await this.achievementTypeModel.bulkWrite(
      DEFAULT_ACHIEVEMENT_TYPES.map((type) => ({
        updateOne: {
          filter: { code: type.code },
          update: { $setOnInsert: { ...type, _id: uuidv7() } },
          upsert: true,
        },
      })),
    );
  }

  async listTypes(user: AuthUser): Promise<AchievementTypeResponse[]> {
    this.assertStudent(user);
    const types = await this.achievementTypeModel.find().sort({ name: 1 }).lean().exec();
    return types.map((type) => this.mapType(type));
  }

  async listMine(user: AuthUser): Promise<StudentAchievementResponse[]> {
    this.assertStudent(user);
    const achievements = await this.studentAchievementModel
      .find({ studentId: user.id })
      .sort({ updatedAt: -1 })
      .lean()
      .exec();
    return this.hydrateAchievements(achievements);
  }

  async create(
    user: AuthUser,
    dto: CreateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const type = await this.requireType(dto.achievementTypeId);
    this.validateAttributes(type.attributesSchema, dto.attributes ?? {});

    const achievementId = uuidv7();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.create(
          [
            {
              _id: achievementId,
              studentId: user.id,
              achievementTypeId: type._id,
              title: dto.title.trim(),
              issuer: dto.issuer.trim(),
              issuedDate: new Date(dto.issuedDate),
              numericValue: dto.numericValue ?? null,
              textValue: dto.textValue?.trim() || null,
              level: dto.level?.trim() || null,
              attributes: dto.attributes ?? {},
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
    return this.getOwnedResponse(user.id, achievementId);
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdateAchievementDto,
  ): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const current = await this.requireOwnedEditable(user.id, id);
    const type = await this.requireType(dto.achievementTypeId ?? current.achievementTypeId);
    const attributes = dto.attributes ?? current.attributes;
    this.validateAttributes(type.attributesSchema, attributes);

    const update: Record<string, unknown> = {
      achievementTypeId: type._id,
      attributes,
    };
    if (dto.title !== undefined) update.title = dto.title.trim();
    if (dto.issuer !== undefined) update.issuer = dto.issuer.trim();
    if (dto.issuedDate !== undefined) update.issuedDate = new Date(dto.issuedDate);
    if (dto.numericValue !== undefined) update.numericValue = dto.numericValue;
    if (dto.textValue !== undefined) update.textValue = dto.textValue.trim() || null;
    if (dto.level !== undefined) update.level = dto.level.trim() || null;

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.studentAchievementModel.updateOne({ _id: id }, { $set: update }, { session });
        await this.achievementHistoryModel.create(
          [
            {
              achievementId: id,
              actorId: user.id,
              action: 'UPDATE',
              previousStatus: current.status,
              newStatus: current.status,
              reason: null,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.getOwnedResponse(user.id, id);
  }

  async remove(user: AuthUser, id: string): Promise<null> {
    this.assertStudent(user);
    const current = await this.requireOwnedEditable(user.id, id);
    const links = await this.achievementFileModel.find({ achievementId: id }).lean().exec();
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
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
    await Promise.all(links.map((link) => this.removeUnreferencedFile(link.fileId)));
    return null;
  }

  async submit(user: AuthUser, id: string): Promise<StudentAchievementResponse> {
    this.assertStudent(user);
    const current = await this.requireOwnedEditable(user.id, id);
    const type = await this.requireType(current.achievementTypeId);
    this.validateAttributes(type.attributesSchema, current.attributes);
    const evidenceCount = await this.achievementFileModel.countDocuments({ achievementId: id });
    if (evidenceCount === 0) {
      throw new BadRequestException('Vui lòng tải lên ít nhất một tệp minh chứng trước khi nộp.');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await this.studentAchievementModel.updateOne(
          { _id: id, studentId: user.id, status: current.status },
          { $set: { status: 'PENDING', reviewerComment: null } },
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
    return this.getOwnedResponse(user.id, id);
  }

  async uploadEvidence(
    user: AuthUser,
    achievementId: string,
    documentType: string,
    uploadedFile: UploadedFile | undefined,
  ): Promise<AchievementEvidenceResponse> {
    this.assertStudent(user);
    if (!uploadedFile) {
      throw new BadRequestException('Vui lòng chọn tệp minh chứng.');
    }

    try {
      await this.requireOwnedEditable(user.id, achievementId);
      const mimeType = await this.detectMimeType(uploadedFile.path);
      const checksum = await this.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel.findOne({ checksum, deletedAt: null }).lean().exec();

      if (file) {
        await this.safeUnlink(uploadedFile.path);
      } else {
        const extension = this.extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);
        await this.moveFile(uploadedFile.path, destination);
        try {
          file = (
            await this.fileModel.create({
              _id: uuidv7(),
              originalName: basename(uploadedFile.originalname),
              storageProvider: 'local',
              storageKey,
              mimeType,
              sizeBytes: uploadedFile.size,
              checksum,
              uploadedByUserId: user.id,
            })
          ).toObject();
        } catch (error) {
          await this.safeUnlink(destination);
          if ((error as { code?: number }).code !== 11000) throw error;
          file = await this.fileModel.findOne({ checksum, deletedAt: null }).lean().exec();
          if (!file) throw error;
        }
      }

      const existingLink = await this.achievementFileModel
        .findOne({ achievementId, fileId: file._id })
        .lean()
        .exec();
      if (existingLink) {
        throw new ConflictException('Tệp minh chứng này đã được đính kèm vào thành tích.');
      }
      const link = await this.achievementFileModel.create({
        _id: uuidv7(),
        achievementId,
        fileId: file._id,
        documentType: documentType.trim(),
        verificationStatus: 'PENDING',
      });
      return this.mapEvidence(link.toObject(), file);
    } catch (error) {
      await this.safeUnlink(uploadedFile.path);
      throw error;
    }
  }

  private assertStudent(user: AuthUser): void {
    if (!user.roleCodes.includes('STUDENT')) {
      throw new ForbiddenException('Chức năng này chỉ dành cho sinh viên.');
    }
  }

  private async requireType(id: string): Promise<AchievementTypeDocument> {
    const type = await this.achievementTypeModel.findById(id).exec();
    if (!type) throw new BadRequestException('Loại thành tích không tồn tại.');
    return type;
  }

  private async requireOwnedEditable(
    studentId: string,
    id: string,
  ): Promise<StudentAchievementDocument> {
    const achievement = await this.studentAchievementModel.findOne({ _id: id, studentId }).exec();
    if (!achievement) throw new NotFoundException('Không tìm thấy thành tích.');
    if (achievement.status !== 'DRAFT' && achievement.status !== 'NEEDS_SUPPLEMENT') {
      throw new ConflictException('Chỉ có thể chỉnh sửa bản nháp hoặc hồ sơ cần bổ sung.');
    }
    return achievement;
  }

  private validateAttributes(
    schema: AchievementAttributeField[],
    attributes: Record<string, unknown>,
  ): void {
    const allowedKeys = new Set(schema.map((field) => field.key));
    for (const key of Object.keys(attributes)) {
      if (!allowedKeys.has(key)) {
        throw new BadRequestException(`Thuộc tính "${key}" không thuộc bộ tiêu chí.`);
      }
    }
    for (const field of schema) {
      const value = attributes[field.key];
      if (field.required && (value === undefined || value === null || value === '')) {
        throw new BadRequestException(`Vui lòng nhập "${field.label}".`);
      }
      if (value === undefined || value === null || value === '') continue;
      if (field.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
        throw new BadRequestException(`"${field.label}" phải là số hợp lệ.`);
      }
      if (field.type !== 'number' && typeof value !== 'string') {
        throw new BadRequestException(`"${field.label}" phải là chuỗi.`);
      }
      if (field.type === 'select' && field.options && !field.options.includes(String(value))) {
        throw new BadRequestException(`Giá trị của "${field.label}" không hợp lệ.`);
      }
    }
  }

  private async getOwnedResponse(studentId: string, id: string): Promise<StudentAchievementResponse> {
    const achievement = await this.studentAchievementModel.findOne({ _id: id, studentId }).lean().exec();
    if (!achievement) throw new NotFoundException('Không tìm thấy thành tích.');
    return (await this.hydrateAchievements([achievement]))[0];
  }

  private async hydrateAchievements(
    achievements: Array<Record<string, any>>,
  ): Promise<StudentAchievementResponse[]> {
    if (achievements.length === 0) return [];
    const typeIds = [...new Set(achievements.map((item) => item.achievementTypeId))];
    const achievementIds = achievements.map((item) => item._id);
    const [types, links] = await Promise.all([
      this.achievementTypeModel.find({ _id: { $in: typeIds } }).lean().exec(),
      this.achievementFileModel.find({ achievementId: { $in: achievementIds } }).lean().exec(),
    ]);
    const files = await this.fileModel
      .find({ _id: { $in: links.map((link) => link.fileId) }, deletedAt: null })
      .lean()
      .exec();
    const typeById = new Map(types.map((type) => [type._id, type]));
    const fileById = new Map(files.map((file) => [file._id, file]));
    const linksByAchievement = new Map<string, AchievementEvidenceResponse[]>();
    for (const link of links) {
      const file = fileById.get(link.fileId);
      if (!file) continue;
      const evidence = linksByAchievement.get(link.achievementId) ?? [];
      evidence.push(this.mapEvidence(link, file));
      linksByAchievement.set(link.achievementId, evidence);
    }

    return achievements.map((achievement) => {
      const type = typeById.get(achievement.achievementTypeId);
      if (!type) throw new ConflictException('Loại thành tích đã bị thiếu khỏi hệ thống.');
      return {
        id: achievement._id,
        achievementType: this.mapType(type),
        title: achievement.title,
        issuer: achievement.issuer,
        issuedDate: new Date(achievement.issuedDate).toISOString(),
        numericValue: achievement.numericValue ?? null,
        textValue: achievement.textValue ?? null,
        level: achievement.level ?? null,
        attributes: achievement.attributes ?? {},
        status: achievement.status,
        reviewerComment: achievement.reviewerComment ?? null,
        evidence: linksByAchievement.get(achievement._id) ?? [],
        createdAt: new Date(achievement.createdAt).toISOString(),
        updatedAt: new Date(achievement.updatedAt).toISOString(),
      };
    });
  }

  private mapType(type: Record<string, any>): AchievementTypeResponse {
    return {
      id: String(type._id),
      code: type.code,
      name: type.name,
      description: type.description,
      attributesSchema: type.attributesSchema ?? [],
    };
  }

  private mapEvidence(
    link: Record<string, any>,
    file: Record<string, any>,
  ): AchievementEvidenceResponse {
    return {
      id: String(link._id),
      fileId: String(file._id),
      documentType: link.documentType,
      originalName: file.originalName,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
      verificationStatus: link.verificationStatus,
    };
  }

  private async detectMimeType(path: string): Promise<string> {
    const handle = await open(path, 'r');
    try {
      const buffer = Buffer.alloc(4100);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      const header = buffer.subarray(0, bytesRead);
      if (header.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
      if (header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
      if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg';
      throw new UnsupportedMediaTypeException('Chỉ chấp nhận tệp PDF, PNG hoặc JPEG hợp lệ.');
    } finally {
      await handle.close();
    }
  }

  private async calculateChecksum(path: string): Promise<string> {
    const hash = createHash('sha256');
    await pipeline(
      createReadStream(path),
      new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          hash.update(chunk);
          callback(null, chunk);
        },
      }),
      new Transform({
        transform(_chunk, _encoding, callback) {
          callback();
        },
      }),
    );
    return hash.digest('hex');
  }

  private extensionForMime(mimeType: string): string {
    if (mimeType === 'application/pdf') return '.pdf';
    if (mimeType === 'image/png') return '.png';
    return '.jpg';
  }

  private async moveFile(source: string, destination: string): Promise<void> {
    try {
      await rename(source, destination);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
      await copyFile(source, destination);
      await unlink(source);
    }
  }

  private async safeUnlink(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  private async removeUnreferencedFile(fileId: string): Promise<void> {
    if ((await this.achievementFileModel.countDocuments({ fileId })) > 0) return;
    const file = await this.fileModel.findById(fileId).select('+storageKey').exec();
    if (!file || file.deletedAt) return;
    file.deletedAt = new Date();
    await file.save();
    await this.safeUnlink(join(this.uploadDirectory, file.storageKey));
  }
}
