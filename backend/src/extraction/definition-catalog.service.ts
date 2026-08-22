import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { buildCatalogDescriptor } from './definition-catalog';
import {
  DefinitionCatalogSnapshotDocument,
  DefinitionCatalogSnapshotEntity,
} from './schemas/definition-catalog-snapshot.schema';
import {
  DocumentDefinitionDocument,
  DocumentDefinitionEntity,
} from './schemas/document-definition.schema';

@Injectable()
export class DefinitionCatalogService implements OnModuleInit {
  private readonly logger = new Logger(DefinitionCatalogService.name);

  constructor(
    @InjectModel(DocumentDefinitionEntity.name)
    private readonly definitionsModel: Model<DocumentDefinitionDocument>,
    @InjectModel(DefinitionCatalogSnapshotEntity.name)
    private readonly catalogModel: Model<DefinitionCatalogSnapshotDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    const publishedDefinitions = await this.definitionsModel
      .find({ status: 'PUBLISHED' })
      .select({ definitionHash: 1, definitionId: 1, version: 1 })
      .lean()
      .exec();
    const descriptor = buildCatalogDescriptor(publishedDefinitions);

    await this.catalogModel.updateOne(
      { snapshotId: descriptor.snapshotId },
      {
        $set: {
          catalogHash: descriptor.catalogHash,
          definitions: descriptor.definitions,
          isCurrentActive: true,
        },
        $setOnInsert: { snapshotId: descriptor.snapshotId },
      },
      { upsert: true },
    );
    await this.catalogModel.updateMany(
      { isCurrentActive: true, snapshotId: { $ne: descriptor.snapshotId } },
      { $set: { isCurrentActive: false } },
    );
    this.logger.log(
      `Published ${descriptor.snapshotId} with ${descriptor.definitions.length} document definitions`,
    );
  }
}
