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

  @Prop({ required: true, trim: true })
  originalName!: string;

  @Prop({ default: 'local', enum: ['local'], required: true })
  storageProvider!: 'local';

  @Prop({ required: true, select: false, unique: true })
  storageKey!: string;

  @Prop({ required: true, trim: true })
  mimeType!: string;

  @Prop({ min: 1, required: true })
  sizeBytes!: number;

  @Prop({ index: true, required: true, unique: true })
  checksum!: string;

  @Prop({ required: true, type: String })
  uploadedByUserId!: string;

  @Prop({ default: null, type: Date })
  deletedAt!: Date | null;

  createdAt!: Date;
}

export type FileDocument = HydratedDocument<FileEntity>;
export const FileSchema = SchemaFactory.createForClass(FileEntity);
