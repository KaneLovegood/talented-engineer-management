import { createHash } from 'node:crypto';

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  DefinitionCatalogSnapshotDocument,
  DefinitionCatalogSnapshotEntity,
} from './schemas/definition-catalog-snapshot.schema';
import {
  DocumentDefinitionDocument,
  DocumentDefinitionEntity,
} from './schemas/document-definition.schema';

export interface CatalogDefinitionPointerInput {
  definitionId: string;
  version: number;
  definitionHash: string;
}

export interface CatalogDescriptor {
  snapshotId: string;
  catalogHash: string;
  definitions: CatalogDefinitionPointerInput[];
}

export function buildCatalogDescriptor(
  definitions: CatalogDefinitionPointerInput[],
): CatalogDescriptor {
  const pointers = definitions
    .map(({ definitionHash, definitionId, version }) => ({
      definitionHash,
      definitionId,
      version,
    }))
    .sort(
      (left, right) =>
        left.definitionId.localeCompare(right.definitionId) || left.version - right.version,
    );
  const catalogHash = createHash('sha256').update(JSON.stringify(pointers)).digest('hex');
  return {
    snapshotId: `catalog_${catalogHash.slice(0, 16)}`,
    catalogHash,
    definitions: pointers,
  };
}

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
