import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, type HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

@Schema({ collection: 'evaluation_cycles', timestamps: true, versionKey: false })
export class EvaluationCycleEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ enum: ['ADMISSION', 'PROMOTION', 'COMPLETION'], required: true })
  type!: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';

  @Prop({ index: true, ref: 'CriteriaProfileEntity', required: true, type: Types.ObjectId })
  criteriaProfileId!: Types.ObjectId;

  @Prop({ required: true })
  applicationStartAt!: Date;

  @Prop({ index: true, required: true })
  applicationEndAt!: Date;

  @Prop({ enum: ['OPEN', 'CLOSED', 'CANCELLED'], index: true, required: true })
  status!: 'OPEN' | 'CLOSED' | 'CANCELLED';

  createdAt!: Date;
  updatedAt!: Date;
}

export type EvaluationCycleDocument = HydratedDocument<EvaluationCycleEntity>;
export const EvaluationCycleSchema = SchemaFactory.createForClass(EvaluationCycleEntity);
