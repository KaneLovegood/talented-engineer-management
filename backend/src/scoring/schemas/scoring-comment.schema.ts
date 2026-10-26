import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export type ScoringCommentTargetType = 'RULE_SET' | 'CRITERION' | 'FORM_FIELD' | 'GENERAL';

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

@Schema({ collection: 'scoring_comments', timestamps: true, versionKey: false })
export class ScoringRuleSetCommentEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  ruleSetId!: string;

  @Prop({ default: null, index: true, type: String })
  versionId?: string | null;

  @Prop({
    default: 'GENERAL',
    enum: ['RULE_SET', 'CRITERION', 'FORM_FIELD', 'GENERAL'],
    required: true,
    type: String,
  })
  targetType!: ScoringCommentTargetType;

  @Prop({ default: null, index: true, type: String })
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

  createdAt!: Date;
  updatedAt!: Date;
}

export type ScoringRuleSetCommentDocument = HydratedDocument<ScoringRuleSetCommentEntity>;
export const ScoringRuleSetCommentSchema = SchemaFactory.createForClass(
  ScoringRuleSetCommentEntity,
);
