import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'majors', timestamps: true, versionKey: false })
export class MajorEntity {
  @Prop({ required: true, trim: true, uppercase: true, unique: true })
  code!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true })
  facultyCode!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: true, required: true })
  isActive!: boolean;
}

export type MajorDocument = HydratedDocument<MajorEntity>;
export const MajorSchema = SchemaFactory.createForClass(MajorEntity);
