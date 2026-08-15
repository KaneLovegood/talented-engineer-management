import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'organizational_units', timestamps: true, versionKey: false })
export class FacultyEntity {
  @Prop({ required: true, trim: true, uppercase: true, unique: true })
  code!: string;

  @Prop({ required: true, trim: true })
  name!: string;

  @Prop({ default: true, required: true })
  isActive!: boolean;
}

export type FacultyDocument = HydratedDocument<FacultyEntity>;
export const FacultySchema = SchemaFactory.createForClass(FacultyEntity);
