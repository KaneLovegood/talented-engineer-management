import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({
  collection: 'files',
  timestamps: { createdAt: 'createdAt', updatedAt: false },
  versionKey: false,
})
export class FileEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true, type: String })
  originalName!: string;

  @Prop({ default: 'local', enum: ['local', 'minio'], required: true, type: String })
  storageProvider!: 'local' | 'minio';

  @Prop({ required: true, select: false, unique: true, type: String })
  storageKey!: string;

  @Prop({ required: true, trim: true, type: String })
  mimeType!: string;

  @Prop({ min: 1, required: true, type: Number })
  sizeBytes!: number;

  @Prop({ required: true, type: String })
  checksum!: string;

  @Prop({ required: true, type: String })
  uploadedByUserId!: string;

  @Prop({ default: null, type: Date })
  deletedAt!: Date | null;

  createdAt!: Date;
}

export type FileDocument = HydratedDocument<FileEntity>;
export const FileSchema = SchemaFactory.createForClass(FileEntity);
FileSchema.index(
  { uploadedByUserId: 1, checksum: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null } },
);
