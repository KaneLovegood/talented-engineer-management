import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'roles', timestamps: true, versionKey: false })
export class RoleEntity {
  @Prop({ required: true, trim: true, unique: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  @Prop({ default: false, type: Boolean })
  isSystem!: boolean;

  @Prop({ default: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'], required: true, type: String })
  status!: 'ACTIVE' | 'INACTIVE';

  @Prop({
    default: 'ALL',
    enum: ['ALL', 'FACULTY', 'MAJOR', 'PROGRAM', 'OWN'],
    required: true,
    type: String,
  })
  scope!: 'ALL' | 'FACULTY' | 'MAJOR' | 'PROGRAM' | 'OWN';

  createdAt!: Date;
  updatedAt!: Date;
}

export type RoleDocument = HydratedDocument<RoleEntity>;
export const RoleSchema = SchemaFactory.createForClass(RoleEntity);
