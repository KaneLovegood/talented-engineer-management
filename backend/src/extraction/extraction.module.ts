import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import {
  AchievementFileEntity,
  AchievementFileSchema,
} from '../achievements/schemas/achievement-file.schema';
import {
  AchievementTypeEntity,
  AchievementTypeSchema,
} from '../achievements/schemas/achievement-type.schema';
import { FileEntity, FileSchema } from '../achievements/schemas/file.schema';
import {
  StudentAchievementEntity,
  StudentAchievementSchema,
} from '../achievements/schemas/student-achievement.schema';
import { RolesGuard } from '../auth/guards/roles.guard';
import { DefinitionCatalogService } from './definition-catalog.service';
import { ExtractionJobsController } from './extraction-jobs.controller';
import { ExtractionJobsService } from './extraction-jobs.service';
import { ExtractionReleaseGatesService } from './extraction-release-gates.service';
import { ExtractionWorkerController } from './extraction-worker.controller';
import { ExtractionWorkerGuard } from './guards/extraction-worker.guard';
import {
  ClassificationDecisionEntity,
  ClassificationDecisionSchema,
} from './schemas/classification-decision.schema';
import {
  DefinitionCatalogSnapshotEntity,
  DefinitionCatalogSnapshotSchema,
} from './schemas/definition-catalog-snapshot.schema';
import {
  DocumentDefinitionEntity,
  DocumentDefinitionSchema,
} from './schemas/document-definition.schema';
import {
  ExecutionManifestEntity,
  ExecutionManifestSchema,
} from './schemas/execution-manifest.schema';
import {
  ExtractionConfirmationEntity,
  ExtractionConfirmationSchema,
} from './schemas/extraction-confirmation.schema';
import { ExtractionJobEntity, ExtractionJobSchema } from './schemas/extraction-job.schema';
import { ExtractionResultEntity, ExtractionResultSchema } from './schemas/extraction-result.schema';
import {
  VerificationRevisionEntity,
  VerificationRevisionSchema,
} from './schemas/verification-revision.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ExtractionJobEntity.name, schema: ExtractionJobSchema },
      { name: ExtractionResultEntity.name, schema: ExtractionResultSchema },
      { name: ExtractionConfirmationEntity.name, schema: ExtractionConfirmationSchema },
      { name: DocumentDefinitionEntity.name, schema: DocumentDefinitionSchema },
      { name: DefinitionCatalogSnapshotEntity.name, schema: DefinitionCatalogSnapshotSchema },
      { name: ExecutionManifestEntity.name, schema: ExecutionManifestSchema },
      { name: ClassificationDecisionEntity.name, schema: ClassificationDecisionSchema },
      { name: VerificationRevisionEntity.name, schema: VerificationRevisionSchema },
      { name: AchievementFileEntity.name, schema: AchievementFileSchema },
      { name: AchievementTypeEntity.name, schema: AchievementTypeSchema },
      { name: StudentAchievementEntity.name, schema: StudentAchievementSchema },
      { name: FileEntity.name, schema: FileSchema },
    ]),
  ],
  controllers: [ExtractionJobsController, ExtractionWorkerController],
  providers: [
    ExtractionJobsService,
    ExtractionReleaseGatesService,
    DefinitionCatalogService,
    ExtractionWorkerGuard,
    RolesGuard,
  ],
  exports: [ExtractionJobsService, ExtractionReleaseGatesService, DefinitionCatalogService],
})
export class ExtractionModule {}
