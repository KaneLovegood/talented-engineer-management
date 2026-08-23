import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { RBAC_SCOPES, type RbacScope } from '../rbac.types';

@Schema({ collection: 'role_permissions', timestamps: true, versionKey: false })
export class RolePermissionEntity {
  @Prop({ index: true, required: true, trim: true, uppercase: true, type: String })
  roleCode!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true, type: String })
  permissionCode!: string;

  @Prop({ default: 'ALL', enum: [...RBAC_SCOPES], required: true, type: String })
  scope!: RbacScope;

  createdAt!: Date;
  updatedAt!: Date;
}

export type RolePermissionDocument = HydratedDocument<RolePermissionEntity>;
export const RolePermissionSchema = SchemaFactory.createForClass(RolePermissionEntity);

RolePermissionSchema.index({ roleCode: 1, permissionCode: 1 }, { unique: true });
