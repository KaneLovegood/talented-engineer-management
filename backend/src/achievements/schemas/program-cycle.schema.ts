import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

export interface CycleScoringRuleSetSnapshot {
  versionId: string;
  versionNumber: number;
  scoringRuleSetId: string;
  ruleSetName: string;
  entryCohortCode: string | null;
  scoringPolicy: 'LEGACY' | 'SUBMITTED_ONLY';
  criteria: Array<Record<string, unknown>>;
  applicationFormTemplate: Record<string, unknown> | null;
  capturedAt: Date;
}

@Schema({ collection: 'program_cycles', timestamps: true, versionKey: false })
export class EvaluationCycleEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ required: true, type: String })
  programId!: string;

  @Prop({ required: true, trim: true })
  academicYear!: string;

  @Prop({
    enum: ['ADMISSION', 'PROMOTION', 'COMPLETION', 'SUPPLEMENTARY_RECRUITMENT'],
    required: true,
  })
  type!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION' | 'SUPPLEMENTARY_RECRUITMENT';

  @Prop({ default: 1, min: 1, required: true, type: Number })
  roundNumber!: number;

  @Prop({ index: true, required: true, type: String })
  scoringRuleSetVersionId!: string;

  @Prop({ default: [], type: [Object] })
  scoringRuleSetVersionHistory!: Array<{
    versionId: string;
    replacedAt: Date;
    replacedByUserId: string;
    reason: string;
  }>;

  @Prop({ default: null, min: 1, type: Number })
  eligibleUniversityYear!: number | null;

  /** Source KSTN year captured when opening a PROMOTION/COMPLETION roster cycle. */
  @Prop({ default: null, min: 1, type: Number })
  sourceKstnYear!: number | null;

  /** Target KSTN year for PROMOTION roster cycles (sourceKstnYear + 1). */
  @Prop({ default: null, min: 1, type: Number })
  targetKstnYear!: number | null;

  /**
   * Set to the programId while a PROMOTION/COMPLETION cycle occupies an active
   * status, so the partial unique index below keeps a single running cycle per
   * program. Null in every other case.
   */
  @Prop({ default: null, type: String })
  rosterLockKey!: string | null;

  @Prop({ default: null, type: String })
  sourceCycleId!: string | null;

  @Prop({ default: [], type: [String] })
  rosterEnrollmentIds!: string[];

  @Prop({ default: 0, min: 0, type: Number })
  reviewRevision!: number;

  @Prop({ default: null, min: 1, type: Number })
  quota!: number | null;

  @Prop({ default: null, trim: true, type: String })
  description!: string | null;

  @Prop({ default: null, type: SchemaTypes.Decimal128 })
  minimumRequiredScore!: Types.Decimal128 | null;

  @Prop({ default: true, type: Boolean })
  allowPaperSubmission!: boolean;

  @Prop({ default: null, type: SchemaTypes.Mixed })
  applicationFormTemplate!: Record<string, unknown> | null;

  @Prop({ index: true, required: true, type: String })
  createdByUserId!: string;

  @Prop({ required: true })
  applicationStartAt!: Date;

  @Prop({ index: true, required: true })
  applicationEndAt!: Date;

  @Prop({ required: true })
  reviewStartAt!: Date;

  @Prop({ required: true })
  reviewEndAt!: Date;

  @Prop({
    enum: ['DRAFT', 'IN_PROGRESS', 'ENDED'],
    index: true,
    required: true,
  })
  status!: 'DRAFT' | 'IN_PROGRESS' | 'ENDED';

  @Prop({ default: false, type: Boolean })
  intakePaused!: boolean;

  @Prop({ default: null, type: Date })
  endedAt!: Date | null;

  @Prop({ default: null, enum: ['MANUAL', 'DEADLINE', 'CANCELLED', null], type: String })
  endReason!: 'MANUAL' | 'DEADLINE' | 'CANCELLED' | null;

  @Prop({ default: null, type: Date })
  publishedAt!: Date | null;

  @Prop({ default: null, type: Date })
  closedAt!: Date | null;

  @Prop({
    default: {
      status: 'DRAFT',
      proposedCandidateIds: [],
      proposedByUserId: null,
      proposedAt: null,
      proposalNotes: null,
      academicAffairsReviewedByUserId: null,
      academicAffairsReviewedAt: null,
      academicAffairsNotes: null,
      rectorReviewedByUserId: null,
      rectorReviewedAt: null,
      rectorNotes: null,
      rectorDecision: null,
      rectorDecisionNo: null,
      rectorDecisionDate: null,
      rectorSignerName: null,
      academicAffairsReturnedByUserId: null,
      academicAffairsReturnedAt: null,
      academicAffairsReturnNotes: null,
      publishedAt: null,
      publishedByUserId: null,
    },
    type: Object,
  })
  proposal?: {
    status:
      | 'DRAFT'
      | 'SUBMITTED_TO_ACADEMIC_AFFAIRS'
      | 'SUBMITTED_TO_RECTOR'
      | 'WAITING_ACADEMIC_AFFAIRS_RETURN'
      | 'APPROVED_BY_RECTOR'
      | 'REJECTED';
    proposedCandidateIds?: string[];
    proposedByUserId?: string | null;
    proposedAt?: Date | null;
    proposalNotes?: string | null;
    academicAffairsReviewedByUserId?: string | null;
    academicAffairsReviewedAt?: Date | null;
    academicAffairsNotes?: string | null;
    rectorDecision?: 'APPROVED' | 'REJECTED' | null;
    rectorReviewedByUserId?: string | null;
    rectorReviewedAt?: Date | null;
    rectorNotes?: string | null;
    rectorDecisionNo?: string | null;
    rectorDecisionDate?: Date | null;
    rectorSignerName?: string | null;
    academicAffairsReturnedByUserId?: string | null;
    academicAffairsReturnedAt?: Date | null;
    academicAffairsReturnNotes?: string | null;
    publishedAt?: Date | null;
    publishedByUserId?: string | null;
  };

  @Prop({ default: null, type: Object })
  scoringRuleSetSnapshot!: CycleScoringRuleSetSnapshot | null;

  @Prop({ default: null, index: true, type: String })
  pausedForRuleSetEditVersionId!: string | null;

  @Prop({ default: null, index: true, type: Date })
  deletedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type EvaluationCycleDocument = HydratedDocument<EvaluationCycleEntity>;
export const EvaluationCycleSchema = SchemaFactory.createForClass(EvaluationCycleEntity);

/**
 * Backward-compatible alias: the collection stores program cycles but the
 * historical class name is `EvaluationCycleEntity`. Prefer `ProgramCycleEntity`
 * in new code; do not rename the class (destructive for Mongoose model names).
 */
export type ProgramCycleEntity = EvaluationCycleEntity;
export type ProgramCycleDocument = EvaluationCycleDocument;
EvaluationCycleSchema.index(
  { programId: 1, academicYear: 1, type: 1, roundNumber: 1 },
  {
    name: 'program_cycles_round_unique',
    partialFilterExpression: { deletedAt: null },
    unique: true,
  },
);
EvaluationCycleSchema.index({ deletedAt: 1, programId: 1, status: 1 });
EvaluationCycleSchema.index({ deletedAt: 1, programId: 1, type: 1, status: 1 });
EvaluationCycleSchema.index({ programId: 1, status: 1 });
EvaluationCycleSchema.index({ programId: 1, type: 1, status: 1 });
EvaluationCycleSchema.index(
  { rosterLockKey: 1 },
  {
    name: 'program_cycles_active_roster_lock_unique',
    partialFilterExpression: { rosterLockKey: { $type: 'string' } },
    unique: true,
  },
);
