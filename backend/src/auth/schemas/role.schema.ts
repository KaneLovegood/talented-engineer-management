import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { SCOPE_TYPES, type ScopeType } from '../rbac.types';

@Schema({ collection: 'roles', timestamps: true, versionKey: false })
export class RoleEntity {
  @Prop({ required: true, trim: true, unique: true, uppercase: true, type: String })
  code!: string;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  @Prop({ enum: SCOPE_TYPES, required: true, default: 'ALL', type: String })
  scopeType!: ScopeType;

  @Prop({ default: false, type: Boolean })
  isSystem!: boolean;

  @Prop({ default: false, type: Boolean })
  permissionsConfigured!: boolean;

  @Prop({ default: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE'], required: true, type: String })
  status!: 'ACTIVE' | 'INACTIVE';

  createdAt!: Date;
  updatedAt!: Date;
}

export type RoleDocument = HydratedDocument<RoleEntity>;
export const RoleSchema = SchemaFactory.createForClass(RoleEntity);
