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

export type ScoringAccessRequestType = 'EDIT' | 'COMMENT';
export type ScoringAccessRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ScoringCommentTargetType = 'RULE_SET' | 'CRITERION' | 'FORM_FIELD' | 'GENERAL';

@Schema({ _id: false })
export class EmbeddedAccessRequest {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  requesterId!: string;

  @Prop({ required: true, trim: true, type: String })
  requesterCode!: string;

  @Prop({ lowercase: true, required: true, trim: true, type: String })
  requesterEmail!: string;

  @Prop({ required: true, trim: true, type: String })
  requesterName!: string;

  @Prop({ enum: ['EDIT', 'COMMENT'], required: true, type: String })
  requestType!: ScoringAccessRequestType;

  @Prop({ default: '', trim: true, type: String })
  note!: string;

  @Prop({ default: 'PENDING', enum: ['PENDING', 'APPROVED', 'REJECTED'], type: String })
  status!: ScoringAccessRequestStatus;

  @Prop({ default: null, type: String })
  reviewedBy!: string | null;

  @Prop({ default: null, type: Date })
  reviewedAt!: Date | null;

  @Prop({ default: Date.now, type: Date })
  createdAt!: Date;

  @Prop({ default: Date.now, type: Date })
  updatedAt!: Date;
}

export const EmbeddedAccessRequestSchema = SchemaFactory.createForClass(EmbeddedAccessRequest);

export interface ScoringAccessRequestRecord extends EmbeddedAccessRequest {
  ruleSetId: string;
}

@Schema({ _id: false })
export class CommentAuthorInfo {
  @Prop({ required: true, type: String })
  id!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  email?: string;

  @Prop({ default: '', trim: true, type: String })
  roleName?: string;
}

export const CommentAuthorInfoSchema = SchemaFactory.createForClass(CommentAuthorInfo);

@Schema({ _id: false })
export class ScoringCommentReply {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, type: CommentAuthorInfoSchema })
  author!: CommentAuthorInfo;

  @Prop({ required: true, trim: true, type: String })
  content!: string;

  @Prop({ default: Date.now, type: Date })
  createdAt!: Date;
}

export const ScoringCommentReplySchema = SchemaFactory.createForClass(ScoringCommentReply);

@Schema({ _id: false })
export class EmbeddedScoringComment {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ default: null, type: String })
  versionId?: string | null;

  @Prop({
    default: 'GENERAL',
    enum: ['RULE_SET', 'CRITERION', 'FORM_FIELD', 'GENERAL'],
    required: true,
    type: String,
  })
  targetType!: ScoringCommentTargetType;

  @Prop({ default: null, type: String })
  targetId?: string | null;

  @Prop({ default: null, trim: true, type: String })
  targetLabel?: string | null;

  @Prop({ required: true, trim: true, type: String })
  content!: string;

  @Prop({ required: true, type: CommentAuthorInfoSchema })
  author!: CommentAuthorInfo;

  @Prop({ default: [], type: [ScoringCommentReplySchema] })
  replies!: ScoringCommentReply[];

  @Prop({ default: false, type: Boolean })
  isResolved!: boolean;

  @Prop({ default: Date.now, type: Date })
  createdAt!: Date;

  @Prop({ default: Date.now, type: Date })
  updatedAt!: Date;
}

export const EmbeddedScoringCommentSchema = SchemaFactory.createForClass(EmbeddedScoringComment);

export interface ScoringCommentRecord extends EmbeddedScoringComment {
  ruleSetId: string;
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

  /** Applies only to `MAJOR_HEAD` and `KSTN_PROGRAM_COORDINATOR` within the configured `publicationScope`. */
  @Prop({ default: false, type: Boolean })
  canAnyoneEdit!: boolean;

  /** Applies only to `MAJOR_HEAD` and `KSTN_PROGRAM_COORDINATOR` within the configured `publicationScope`. */
  @Prop({ default: true, type: Boolean })
  canAnyoneComment!: boolean;

  @Prop({ default: null, type: Object })
  applicationFormTemplate!: Record<string, unknown> | null;

  /** Embedded access requests (replaces `scoring_set_access_requests` collection). */
  @Prop({ default: [], type: [EmbeddedAccessRequestSchema] })
  accessRequests?: EmbeddedAccessRequest[];

  /** Embedded review comment threads (replaces `scoring_comments` collection). */
  @Prop({ default: [], type: [EmbeddedScoringCommentSchema] })
  comments?: EmbeddedScoringComment[];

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
