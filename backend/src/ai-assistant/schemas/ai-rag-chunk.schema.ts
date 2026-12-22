import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'ai_rag_chunks', timestamps: true, versionKey: false })
export class AiRagChunkEntity {
  @Prop({ required: true, type: String })
  _id!: string;

  @Prop({ required: true, type: String })
  source!: string;

  @Prop({ required: true, type: String })
  heading!: string;

  @Prop({ required: true, type: String })
  content!: string;

  @Prop({ enum: ['STUDENT', 'STAFF', 'BOTH'], required: true, type: String })
  audience!: string;

  @Prop({ required: true, type: String })
  embeddingKey!: string;

  @Prop({ required: true, type: String })
  embeddingModel!: string;

  @Prop({ required: true, type: String })
  provider!: string;

  @Prop({ required: true, type: Number })
  dimensions!: number;

  @Prop({ required: true, type: [Number] })
  vector!: number[];
}

export type AiRagChunkDocument = HydratedDocument<AiRagChunkEntity>;
export const AiRagChunkSchema = SchemaFactory.createForClass(AiRagChunkEntity);
AiRagChunkSchema.index({ source: 1, audience: 1 });
AiRagChunkSchema.index({ embeddingKey: 1 });
