import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export enum PublicationScope {
  SECTOR = 'SECTOR',
  DEPARTMENT = 'DEPARTMENT',
  SCHOOL_WIDE = 'SCHOOL_WIDE',
}

export class CollaboratorPermission {
  @Prop({ required: true, type: String })
  code!: string;

  @Prop({ enum: [1, 2, 3], required: true, type: Number })
  role!: 1 | 2 | 3;
}

@Schema({ collection: 'scoring_sets', timestamps: true, versionKey: false })
export class ScoringRuleSetEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ default: null, index: true, trim: true, type: String })
  entryCohortCode!: string | null;

  @Prop({ index: true, required: true, type: String })
  ownerMajorHeadId!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: '', trim: true })
  description!: string;

  @Prop({ default: '', trim: true, type: String })
  authorName?: string;

  @Prop({ default: '', trim: true, type: String })
  authorRole?: string;

  @Prop({
    default: PublicationScope.DEPARTMENT,
    enum: Object.values(PublicationScope),
    index: true,
    required: true,
    type: String,
  })
  publicationScope!: PublicationScope;

  @Prop({ index: true, trim: true, type: String })
  managingDepartment?: string;

  @Prop({ index: true, trim: true, type: String })
  majorName?: string;

  @Prop({ index: true, trim: true, uppercase: true, type: String })
  majorCode?: string;

  @Prop({ default: true, index: true, required: true, type: Boolean })
  isActive!: boolean;

  @Prop({ default: null, index: true, type: Date })
  deletedAt!: Date | null;

  @Prop({ default: false, index: true, required: true, type: Boolean })
  isSystemTemplate!: boolean;

  @Prop({ default: null, trim: true, type: String, uppercase: true })
  templateCode!: string | null;

  @Prop({
    default: null,
    enum: ['ADMISSION', 'PROMOTION', 'COMPLETION'],
    index: true,
    type: String,
  })
  templateKind!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | null;

  @Prop({ default: [], type: [Object] })
  allowedCoordinatorIds!: Array<{ code: string; role: 1 | 2 | 3 } | string>;

  @Prop({ default: [], index: true, type: [String] })
  editorCodes!: string[];

  @Prop({ default: [], index: true, type: [String] })
  commenterCodes!: string[];

  @Prop({ default: [], index: true, type: [String] })
  viewerCodes!: string[];

  @Prop({ default: false, type: Boolean })
  canAnyoneEdit!: boolean;

  @Prop({ default: false, type: Boolean })
  canAnyoneComment!: boolean;

  @Prop({ default: null, type: Object })
  applicationFormTemplate!: Record<string, unknown> | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetDocument = HydratedDocument<ScoringRuleSetEntity>;
export const ScoringRuleSetSchema = SchemaFactory.createForClass(ScoringRuleSetEntity);
ScoringRuleSetSchema.index(
  { ownerMajorHeadId: 1, entryCohortCode: 1, name: 1 },
  {
    unique: true,
    partialFilterExpression: {
      deletedAt: null,
      isSystemTemplate: false,
      entryCohortCode: { $exists: true },
    },
  },
);
ScoringRuleSetSchema.index(
  { ownerMajorHeadId: 1, templateKind: 1, name: 1 },
  { unique: true, partialFilterExpression: { deletedAt: null, isSystemTemplate: true } },
);
ScoringRuleSetSchema.index(
  { templateCode: 1 },
  { unique: true, partialFilterExpression: { isSystemTemplate: true } },
);
ScoringRuleSetSchema.index({ publicationScope: 1, managingDepartment: 1, majorCode: 1 });
