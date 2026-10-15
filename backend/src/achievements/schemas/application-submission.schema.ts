import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

/**
 * Snapshot bất biến của một lần nộp: form, selections, minh chứng và quyết định
 * ngay trước khi bị bản nộp mới thay thế. unique (applicationId,
 * submissionRevision). Không suy đoán lịch sử không có bằng chứng: bản baseline
 * cho dữ liệu cũ được đánh dấu isBaseline, không gọi là bản nộp gốc phục dựng.
 */
@Schema({ collection: 'application_submissions', timestamps: true, versionKey: false })
export class ApplicationSubmissionEntity {
  @Prop({ default: uuidv7, type: String })
  _id!: string;

  @Prop({ index: true, required: true, type: String })
  applicationId!: string;

  @Prop({ min: 0, required: true, type: Number })
  submissionRevision!: number;

  @Prop({ default: false, type: Boolean })
  isBaseline!: boolean;

  @Prop({ default: null, type: Object })
  applicationForm!: Record<string, unknown> | null;

  @Prop({ default: [], type: [Object] })
  selections!: Array<Record<string, unknown>>;

  @Prop({ default: [], type: [Object] })
  achievements!: Array<Record<string, unknown>>;

  @Prop({ default: null, type: String })
  applicationStatus!: string | null;

  @Prop({ default: null, type: String })
  decisionReason!: string | null;

  @Prop({ default: null, type: Date })
  submittedAt!: Date | null;

  @Prop({ default: null, type: String })
  submittedByUserId!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type ApplicationSubmissionDocument = HydratedDocument<ApplicationSubmissionEntity>;
export const ApplicationSubmissionSchema = SchemaFactory.createForClass(
  ApplicationSubmissionEntity,
);
ApplicationSubmissionSchema.index({ applicationId: 1, submissionRevision: 1 }, { unique: true });
ApplicationSubmissionSchema.index({ applicationId: 1, createdAt: -1 });
