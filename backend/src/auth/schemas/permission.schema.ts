import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { RBAC_ACTIONS, RBAC_RESOURCES, type RbacAction, type RbacResource } from '../rbac.types';

@Schema({ collection: 'permissions', timestamps: true, versionKey: false })
export class PermissionEntity {
  @Prop({ required: true, trim: true, unique: true, uppercase: true, type: String })
  code!: string;

  @Prop({ enum: [...RBAC_RESOURCES], required: true, type: String })
  resource!: RbacResource;

  @Prop({ enum: [...RBAC_ACTIONS], required: true, type: String })
  action!: RbacAction;

  @Prop({ required: true, trim: true, type: String })
  name!: string;

  @Prop({ default: '', trim: true, type: String })
  description!: string;

  createdAt!: Date;
  updatedAt!: Date;
}

export type PermissionDocument = HydratedDocument<PermissionEntity>;
export const PermissionSchema = SchemaFactory.createForClass(PermissionEntity);
