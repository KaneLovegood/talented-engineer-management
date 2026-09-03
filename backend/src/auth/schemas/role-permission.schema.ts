import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { RBAC_SCOPES, type RbacScope } from '../rbac.types';

@Schema({ collection: 'role_permissions', timestamps: true, versionKey: false })
export class RolePermissionEntity {
  @Prop({ index: true, required: true, trim: true, uppercase: true, type: String })
  roleCode!: string;

  @Prop({ index: true, required: true, trim: true, uppercase: true, type: String })
  permissionCode!: string;

  /**
   * Primary scope field — kept for backward compatibility.
   * When `scopes` is non-empty it takes precedence; this falls back for legacy records.
   */
  @Prop({ default: 'ALL', enum: [...RBAC_SCOPES], required: true, type: String })
  scope!: RbacScope;

  /**
   * Multi-scope field. When present and non-empty, overrides `scope`.
   * Allows a single permission to span multiple scope levels simultaneously
   * (e.g. ["FACULTY", "MAJOR"] means apply to both the user's faculty and major).
   */
  @Prop({ default: [], enum: [...RBAC_SCOPES], type: [String] })
  scopes!: RbacScope[];

  createdAt!: Date;
  updatedAt!: Date;
}

export type RolePermissionDocument = HydratedDocument<RolePermissionEntity>;
export const RolePermissionSchema = SchemaFactory.createForClass(RolePermissionEntity);

RolePermissionSchema.index({ roleCode: 1, permissionCode: 1 }, { unique: true });

/** Resolve the effective scope list for a role-permission record */
export function resolveEffectiveScopes(rp: {
  scope: RbacScope;
  scopes?: RbacScope[];
}): RbacScope[] {
  if (rp.scopes && rp.scopes.length > 0) {
    return rp.scopes;
  }
  return [rp.scope];
}
