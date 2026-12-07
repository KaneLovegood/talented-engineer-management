import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { RBAC_SCOPES, type RbacScope, SCOPE_TYPES, type ScopeType } from '../rbac.types';

@Schema({ _id: false })
export class RoleEmbeddedPermission {
  @Prop({ required: true, trim: true, uppercase: true, type: String })
  permissionCode!: string;

  @Prop({ default: 'ALL', enum: [...RBAC_SCOPES], required: true, type: String })
  scope!: RbacScope;

  @Prop({ default: [], enum: [...RBAC_SCOPES], type: [String] })
  scopes!: RbacScope[];
}

export const RoleEmbeddedPermissionSchema = SchemaFactory.createForClass(RoleEmbeddedPermission);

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

  @Prop({ type: [RoleEmbeddedPermissionSchema], default: [] })
  permissions!: RoleEmbeddedPermission[];

  @Prop({ type: [String], default: [] })
  appliedMigrations?: string[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type RoleDocument = HydratedDocument<RoleEntity>;
export const RoleSchema = SchemaFactory.createForClass(RoleEntity);

/** Resolve the effective scope list for an embedded role-permission entry */
export function resolveEffectiveScopes(rp: {
  scope?: RbacScope;
  scopes?: RbacScope[];
}): RbacScope[] {
  if (rp.scopes && rp.scopes.length > 0) {
    return rp.scopes;
  }
  return [rp.scope ?? 'ALL'];
}
