import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export const TEMPLATE_LIBRARY_TYPES = [
  'CRITERIA',
  'ADMISSION_FORM',
  'STUDENT_DECLARATION',
] as const;
export type TemplateLibraryType = (typeof TEMPLATE_LIBRARY_TYPES)[number];

export const TEMPLATE_PUBLICATION_SCOPES = ['SCHOOL_WIDE', 'DEPARTMENT', 'SECTOR'] as const;
export type TemplatePublicationScope = (typeof TEMPLATE_PUBLICATION_SCOPES)[number];

@Schema({ collection: 'template_library', timestamps: true, versionKey: false })
export class TemplateLibraryEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ enum: TEMPLATE_LIBRARY_TYPES, index: true, required: true, type: String })
  templateType!: TemplateLibraryType;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  @Prop({ enum: TEMPLATE_PUBLICATION_SCOPES, index: true, required: true, type: String })
  publicationScope!: TemplatePublicationScope;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  facultyCode!: string | null;

  @Prop({ default: null, index: true, trim: true, uppercase: true, type: String })
  majorCode!: string | null;

  @Prop({ required: true, type: String })
  ownerId!: string;

  @Prop({ default: null, index: true, type: String })
  sourceTemplateId!: string | null;

  @Prop({ default: true, index: true, type: Boolean })
  isActive!: boolean;

  @Prop({ default: {}, type: Object })
  content!: Record<string, unknown>;

  createdAt!: Date;
  updatedAt!: Date;
}

export type TemplateLibraryDocument = HydratedDocument<TemplateLibraryEntity>;
export const TemplateLibrarySchema = SchemaFactory.createForClass(TemplateLibraryEntity);
TemplateLibrarySchema.index({ templateType: 1, publicationScope: 1, facultyCode: 1, majorCode: 1 });
