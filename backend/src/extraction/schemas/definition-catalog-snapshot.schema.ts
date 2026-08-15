import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export interface CatalogDefinitionPointer {
  definitionId: string;
  version: number;
  definitionHash: string;
}

@Schema({ collection: 'definition_catalog_snapshots', timestamps: true, versionKey: false })
export class DefinitionCatalogSnapshotEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, trim: true, type: String, unique: true })
  snapshotId!: string; // e.g. catalog_20260812_01

  @Prop({ required: true, trim: true, type: String })
  catalogHash!: string;

  @Prop({ default: [], type: [SchemaTypes.Mixed] })
  definitions!: CatalogDefinitionPointer[];

  @Prop({ default: true, type: Boolean })
  isCurrentActive!: boolean;

  createdAt!: Date;
  updatedAt!: Date;
}

export type DefinitionCatalogSnapshotDocument = HydratedDocument<DefinitionCatalogSnapshotEntity>;
export const DefinitionCatalogSnapshotSchema = SchemaFactory.createForClass(
  DefinitionCatalogSnapshotEntity,
);
