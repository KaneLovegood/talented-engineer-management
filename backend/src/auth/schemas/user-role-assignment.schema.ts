import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

import { ROLE_CODES, type RoleCode } from '../auth.types';
import { SCOPE_TYPES, type ScopeType } from '../rbac.types';

export type UserRoleAssignmentDocument = HydratedDocument<UserRoleAssignmentEntity>;

@Schema({ collection: 'user_role_assignments', timestamps: true, versionKey: false })
export class UserRoleAssignmentEntity {
  @Prop({ index: true, required: true, trim: true })
  userId!: string;

  @Prop({ enum: ROLE_CODES, index: true, required: true, type: String })
  roleCode!: RoleCode;

  @Prop({ enum: SCOPE_TYPES, required: true, default: 'ALL', type: String })
  scopeType!: ScopeType;

  @Prop({ required: true, trim: true, default: '*' })
  scopeId!: string; // '*', 'FIT', 'SE', 'FIT_SE_K18'

  @Prop({ trim: true })
  assignedBy?: string;

  @Prop({
    enum: ['ACTIVE', 'DISABLED'],
    default: 'ACTIVE',
    required: true,
    index: true,
    type: String,
  })
  status!: 'ACTIVE' | 'DISABLED';

  @Prop({ default: () => new Date(), required: true })
  validFrom!: Date;

  @Prop()
  validTo?: Date;
}

export const UserRoleAssignmentSchema = SchemaFactory.createForClass(UserRoleAssignmentEntity);
UserRoleAssignmentSchema.index({ userId: 1, roleCode: 1, status: 1 });
