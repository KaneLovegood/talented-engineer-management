import { basename, join } from 'node:path';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { type ProgramDocument, ProgramEntity } from '../../programs/schemas/program.schema';
import { MinioStorageService } from '../../storage/minio-storage.service';
import type {
  AchievementEvidenceResponse,
  EvidenceDownload,
  UploadedFile,
} from '../achievement.types';
import {
  assertStudent,
  decodeFilename,
  extensionForMime,
  mapEvidence,
} from '../lib/achievement-utils';
import { type ApplicationDocument, ApplicationEntity } from '../schemas/application.schema';
import { type FileDocument, FileEntity } from '../schemas/file.schema';
import {
  type EvaluationCycleDocument,
  EvaluationCycleEntity,
} from '../schemas/program-cycle.schema';
import {
  getActiveAchievementFiles,
  type StudentAchievementDocument,
  StudentAchievementEntity,
  type StudentAchievementFile,
} from '../schemas/student-achievement.schema';
import { AchievementEditPolicyService } from './achievement-edit-policy.service';
import { AchievementFileStorageService } from './achievement-file-storage.service';
import { ApplicationLockService } from './application-lock.service';
import { StudentAchievementService } from './student-achievement.service';

/**
 * Minh chứng (evidence) của thành tích: tải lên, xóa, tải xuống kèm phân
 * quyền. Được AchievementsService (facade) khởi tạo nội bộ và ủy quyền toàn
 * bộ API minh chứng.
 */
@Injectable()
export class AchievementEvidenceService {
  private readonly uploadDirectory: string;
  private readonly isMinio: boolean;

  constructor(
    configService: ConfigService,
    private readonly connection: Connection,
    private readonly editPolicy: AchievementEditPolicyService,
    @InjectModel(FileEntity.name)
    private readonly fileModel: Model<FileDocument>,
    @InjectModel(StudentAchievementEntity.name)
    private readonly studentAchievementModel: Model<StudentAchievementDocument>,
    @InjectModel(ApplicationEntity.name)
    private readonly applicationModel: Model<ApplicationDocument>,
    @InjectModel(EvaluationCycleEntity.name)
    private readonly evaluationCycleModel: Model<EvaluationCycleDocument>,
    @InjectModel(ProgramEntity.name)
    private readonly programModel: Model<ProgramDocument>,
    private readonly minioStorageService: MinioStorageService,
    private readonly fileStorage: AchievementFileStorageService,
    private readonly studentAchievements: StudentAchievementService,
    private readonly applicationLocks: ApplicationLockService,
  ) {
    this.uploadDirectory =
      configService.get<string>('ACHIEVEMENT_UPLOAD_DIR') ??
      join(process.cwd(), 'uploads', 'achievements');
    this.isMinio =
      (configService.get<string>('STORAGE_PROVIDER') ?? 'local').toLowerCase() === 'minio';
  }

  async uploadEvidence(
    user: AuthUser,
    achievementId: string,
    documentType: string,
    uploadedFile: UploadedFile | undefined,
  ): Promise<AchievementEvidenceResponse> {
    assertStudent(user);
    if (!uploadedFile) {
      throw new BadRequestException('Vui lòng chọn tệp minh chứng.');
    }

    try {
      const current = await this.editPolicy.assertAchievementEditable(achievementId, user.id);
      const mimeType = await this.fileStorage.detectMimeType(
        uploadedFile.path,
        basename(decodeFilename(uploadedFile.originalname)),
      );
      const checksum = await this.fileStorage.calculateChecksum(uploadedFile.path);
      let file = await this.fileModel
        .findOne({ checksum, uploadedByUserId: user.id })
        .select('+storageKey')
        .lean()
        .exec();

      if (file && !file.deletedAt) {
        if (
          this.isMinio &&
          this.minioStorageService.isEnabled() &&
          file.storageProvider !== 'minio' &&
          file.storageKey
        ) {
          await this.minioStorageService.uploadFile(file.storageKey, uploadedFile.path, mimeType);
          await this.fileModel.updateOne({ _id: file._id }, { $set: { storageProvider: 'minio' } });
        }
        await this.fileStorage.safeUnlink(uploadedFile.path);
      } else {
        const extension = extensionForMime(mimeType);
        const storageKey = `${uuidv7()}${extension}`;
        const destination = join(this.uploadDirectory, storageKey);

        let storageProvider: 'local' | 'minio' = 'local';
        if (this.isMinio && this.minioStorageService.isEnabled()) {
          await this.minioStorageService.uploadFile(storageKey, uploadedFile.path, mimeType);
          await this.fileStorage.safeUnlink(uploadedFile.path);
          storageProvider = 'minio';
        } else {
          await this.fileStorage.moveFile(uploadedFile.path, destination);
        }

        if (file && file.deletedAt) {
          await this.fileModel.updateOne(
            { _id: file._id },
            {
              $set: {
                deletedAt: null,
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                storageProvider,
                storageKey,
                mimeType,
                sizeBytes: uploadedFile.size,
              },
            },
          );
          file = await this.fileModel.findById(file._id).select('+storageKey').lean().exec();
        } else {
          try {
            file = (
              await this.fileModel.create({
                _id: uuidv7(),
                originalName: basename(decodeFilename(uploadedFile.originalname)),
                storageProvider,
                storageKey,
                mimeType,
                sizeBytes: uploadedFile.size,
                checksum,
                uploadedByUserId: user.id,
              })
            ).toObject();
          } catch (error) {
            if (storageProvider === 'minio') {
              await this.minioStorageService.deleteFile(storageKey);
            } else {
              await this.fileStorage.safeUnlink(destination);
            }
            if ((error as { code?: number }).code !== 11000) {
              throw error;
            }
            file = await this.fileModel
              .findOne({ checksum, uploadedByUserId: user.id })
              .lean()
              .exec();
            if (!file) {
              throw error;
            }
          }
        }
      }

      const currentFiles = (current as { files?: StudentAchievementFile[] }).files ?? [];
      const existingLink = currentFiles.find((item) => item.fileId === file!._id);
      if (existingLink && !existingLink.deletedAt) {
        throw new ConflictException('Tệp minh chứng này đã được đính kèm vào thành tích.');
      }
      const session = await this.connection.startSession();
      let link: StudentAchievementFile | undefined;
      try {
        await session.withTransaction(async () => {
          await this.studentAchievements.assertAchievementLinkedApplicationsWritable(
            achievementId,
            session,
          );
          const freshAchievement = await this.studentAchievementModel
            .findById(achievementId)
            .select({ files: 1 })
            .session(session)
            .lean()
            .exec();
          const allEmbeddedFiles = freshAchievement?.files ?? currentFiles;
          const activeLinks = getActiveAchievementFiles({ files: allEmbeddedFiles });
          if (activeLinks.some((item) => item.fileId === file!._id)) {
            throw new ConflictException('Tệp minh chứng này đã được đính kèm vào thành tích.');
          }
          if (activeLinks.length >= 5) {
            throw new BadRequestException({
              code: 'EVIDENCE_LIMIT_EXCEEDED',
              message: 'Mỗi thành tích chỉ được tải lên tối đa 5 tệp minh chứng.',
            });
          }
          const usedSlots = new Set(
            activeLinks.map((item) => item.slot).filter((slot): slot is number => slot !== null),
          );
          const slot = [0, 1, 2, 3, 4].find((candidate) => !usedSlots.has(candidate));
          if (slot === undefined) {
            throw new ConflictException({
              code: 'EVIDENCE_UPLOAD_CONFLICT',
              message: 'Danh sách minh chứng vừa thay đổi. Vui lòng thử lại.',
            });
          }
          const deletedExisting = allEmbeddedFiles.find(
            (item) => item.fileId === file!._id && item.deletedAt !== null,
          );
          if (deletedExisting) {
            const restored: StudentAchievementFile = {
              ...deletedExisting,
              deletedAt: null,
              documentType: documentType.trim(),
              slot,
              verificationStatus: 'PENDING',
            };
            await this.studentAchievementModel.updateOne(
              { _id: achievementId, 'files._id': deletedExisting._id },
              {
                $set: {
                  'files.$.deletedAt': null,
                  'files.$.documentType': restored.documentType,
                  'files.$.slot': slot,
                  'files.$.verificationStatus': 'PENDING',
                },
              },
              { session },
            );
            link = restored;
          } else {
            const createdLink: StudentAchievementFile = {
              _id: uuidv7(),
              fileId: file!._id,
              documentType: documentType.trim(),
              slot,
              verificationStatus: 'PENDING',
              deletedAt: null,
              createdAt: new Date(),
            };
            await this.studentAchievementModel.updateOne(
              { _id: achievementId },
              { $push: { files: createdLink } },
              { session },
            );
            link = createdLink;
          }
        });
      } finally {
        await session.endSession();
      }
      return mapEvidence(link!, file!);
    } catch (error) {
      await this.fileStorage.safeUnlink(uploadedFile.path);
      throw error;
    }
  }

  async getOwnedAttachmentDownload(
    user: AuthUser,
    attachmentId: string,
  ): Promise<EvidenceDownload> {
    assertStudent(user);
    const file = await this.fileModel
      .findOne({
        _id: attachmentId,
        deletedAt: null,
        uploadedByUserId: user.id,
      })
      .select('+storageKey')
      .lean()
      .exec();
    if (!file) {
      throw new NotFoundException({
        code: 'ATTACHMENT_NOT_FOUND',
        message: 'Không tìm thấy tệp minh chứng đã tải lên.',
      });
    }
    const stream = await this.fileStorage.resolveFileStream(file);
    return {
      stream,
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  async deleteEvidence(user: AuthUser, fileId: string, achievementId?: string): Promise<null> {
    assertStudent(user);
    const matchedAchievements = await this.studentAchievementModel
      .find({
        ...(achievementId ? { _id: achievementId } : {}),
        files: { $elemMatch: { fileId, deletedAt: null } },
      })
      .limit(2)
      .lean()
      .exec();
    if (matchedAchievements.length > 1) {
      throw new ConflictException({
        code: 'ACHIEVEMENT_EVIDENCE_CONTEXT_REQUIRED',
        message: 'Tệp được sử dụng trong nhiều thành tích. Vui lòng chọn thành tích cần gỡ tệp.',
      });
    }
    const [targetAchievement] = matchedAchievements;
    const link = targetAchievement
      ? getActiveAchievementFiles(targetAchievement).find((item) => item.fileId === fileId)
      : undefined;
    if (!targetAchievement || !link) {
      throw new NotFoundException('Không tìm thấy tệp minh chứng.');
    }
    await this.editPolicy.assertAchievementEditable(targetAchievement._id, user.id);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.applicationLocks.lockStudentSubmission(user.id, session);
        await this.studentAchievements.assertAchievementLinkedApplicationsWritable(
          targetAchievement._id,
          session,
        );
        await this.studentAchievementModel.updateOne(
          {
            _id: targetAchievement._id,
            files: { $elemMatch: { _id: link._id, deletedAt: null } },
          },
          { $set: { 'files.$.deletedAt': new Date() } },
          { session },
        );
      });
      // Count committed references while preventing a declaration from publishing new links.
      await session.withTransaction(async () => {
        await this.applicationLocks.lockStudentSubmission(user.id, session);
        await this.fileStorage.removeUnreferencedFile(fileId);
      });
    } finally {
      await session.endSession();
    }
    return null;
  }

  async getEvidenceDownload(user: AuthUser, fileId: string): Promise<EvidenceDownload> {
    const achievement = await this.studentAchievementModel
      .findOne({ files: { $elemMatch: { fileId, deletedAt: null } } })
      .lean()
      .exec();
    let authorized = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
    const isUniversityWideReviewer =
      user.roleCodes.includes('SCHOOL_LEADERSHIP') ||
      user.roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');
    const isScopedReviewer = user.roleCodes.some(
      (role) =>
        role === 'MAJOR_HEAD' ||
        role === 'KSTN_PROGRAM_COORDINATOR' ||
        role === 'FACULTY_ADMINISTRATOR' ||
        role === 'FACULTY_LEADERSHIP_REPRESENTATIVE',
    );

    if (achievement) {
      if (achievement.studentId === user.id) {
        authorized = true;
      }
      if (!authorized && (isUniversityWideReviewer || isScopedReviewer)) {
        const applications = await this.applicationModel
          .find({
            $or: [
              { 'attachedAchievements.sourceAchievementId': achievement._id },
              { 'attachedAchievements.achievementSnapshot.files.fileId': fileId },
            ],
          })
          .select({ evaluationCycleId: 1 })
          .lean()
          .exec();
        if (isUniversityWideReviewer && applications.length > 0) {
          authorized = true;
        } else if (isScopedReviewer) {
          const cycles = await this.evaluationCycleModel
            .find({ _id: { $in: applications.map((item) => item.evaluationCycleId) } })
            .select({ programId: 1 })
            .lean()
            .exec();
          const userPrograms = user.programIds || [];
          const userMajors = user.majorCodes || [];
          const userFaculties = user.facultyCodes || [];
          if (cycles.some((cycle) => userPrograms.includes(cycle.programId))) {
            authorized = true;
          } else if (this.programModel?.find) {
            const programs = await this.programModel
              .find({ _id: { $in: cycles.map((c) => c.programId) } })
              .select({ majorCode: 1, facultyCode: 1 })
              .lean()
              .exec();
            authorized = programs.some(
              (p) => userMajors.includes(p.majorCode) || userFaculties.includes(p.facultyCode),
            );
          }
        }
      }
    } else {
      const candidateFile = await this.fileModel
        .findOne({ _id: fileId, deletedAt: null })
        .lean()
        .exec();
      if (!candidateFile) {
        throw new NotFoundException('Không tìm thấy tệp minh chứng.');
      }
      if (candidateFile.uploadedByUserId === user.id) {
        authorized = true;
      } else {
        const linkedApp = await this.applicationModel
          .findOne({
            $or: [{ paperFormFileId: fileId }, { applicationPdfFileId: fileId }],
            deletedAt: null,
          })
          .lean()
          .exec();
        if (linkedApp) {
          if (linkedApp.studentId === user.id && candidateFile.uploadedByUserId === user.id) {
            authorized = true;
          } else if (isUniversityWideReviewer) {
            authorized = true;
          } else if (isScopedReviewer) {
            const cycle = await this.evaluationCycleModel
              .findById(linkedApp.evaluationCycleId)
              .select({ programId: 1 })
              .lean()
              .exec();
            if (cycle && user.programIds.includes(cycle.programId)) {
              authorized = true;
            } else if (cycle && this.programModel?.findById) {
              const program = await this.programModel
                .findById(cycle.programId)
                .select({ facultyCode: 1, majorCode: 1 })
                .lean()
                .exec();
              authorized = Boolean(
                program &&
                (user.majorCodes.includes(program.majorCode) ||
                  user.facultyCodes.includes(program.facultyCode)),
              );
            }
          }
        }
      }
    }

    if (!authorized) {
      throw new ForbiddenException('Bạn không có quyền tải tệp minh chứng này.');
    }
    const file = await this.fileModel
      .findOne({ _id: fileId, deletedAt: null })
      .select('+storageKey')
      .exec();
    if (!file) {
      throw new NotFoundException('Tệp minh chứng không còn khả dụng.');
    }
    const stream = await this.fileStorage.resolveFileStream(file);
    return {
      stream,
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }
}
