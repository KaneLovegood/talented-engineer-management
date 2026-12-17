import type { Model } from 'mongoose';

import type { RoleDocument } from '../auth/schemas/role.schema';
import type { AiToolExecutionResult } from './ai-assistant.types';
import { ROLE_DISPLAY_LABELS } from './ai-knowledge.data';
import { sanitizeUntrustedPayload } from './ai-security-guard';

const ROLE_SCOPE_LABELS: Record<string, string> = {
  ALL: 'Toàn trường',
  FACULTY: 'Phạm vi Khoa',
  MAJOR: 'Phạm vi Ngành',
  OWN: 'Cá nhân',
};

export interface SystemRoleSummaryItem {
  description: string;
  isSystem: boolean;
  name: string;
  scopeLabel: string;
}

export async function runSystemRolesLookup(
  roleModel?: Model<RoleDocument>,
): Promise<AiToolExecutionResult> {
  let roles: SystemRoleSummaryItem[] = [];
  let sourceType: 'database' | 'fallback_catalog' = 'fallback_catalog';

  if (roleModel && typeof roleModel.find === 'function') {
    const docs = await roleModel
      .find({ status: 'ACTIVE' })
      .select({ description: 1, isSystem: 1, name: 1, scopeType: 1 })
      .sort({ createdAt: 1 })
      .lean()
      .exec();

    sourceType = 'database';
    roles = docs.map((doc) => ({
      description: String(doc.description ?? '').trim(),
      isSystem: Boolean(doc.isSystem),
      name: String(doc.name ?? '').trim(),
      scopeLabel: ROLE_SCOPE_LABELS[String(doc.scopeType ?? 'ALL')] ?? 'Theo phân quyền',
    }));
  } else {
    roles = Object.values(ROLE_DISPLAY_LABELS).map((label) => ({
      description: '',
      isSystem: true,
      name: label,
      scopeLabel: 'Theo phân quyền',
    }));
  }

  return {
    citations: [{ label: 'Danh sách vai trò từ cơ sở dữ liệu', source: 'system_roles' }],
    data: sanitizeUntrustedPayload({
      roles,
      sourceType,
      totalRoles: roles.length,
    }),
    name: 'get_system_roles',
    suggestedActions: [{ href: '/dashboard/permissions', label: 'Mở Cấu hình vai trò' }],
  };
}

export async function resolveUserRoleNamesFromDb(
  roleCodes: readonly string[],
  roleModel?: Model<RoleDocument>,
): Promise<string[]> {
  if (!roleCodes.length) {
    return [];
  }
  if (roleModel && typeof roleModel.find === 'function') {
    const docs = await roleModel
      .find({ code: { $in: [...roleCodes] } })
      .select({ code: 1, name: 1 })
      .lean()
      .exec();
    const byCode = new Map(docs.map((doc) => [String(doc.code), String(doc.name ?? '').trim()]));
    return roleCodes.map((code) => byCode.get(code) || ROLE_DISPLAY_LABELS[code] || code);
  }
  return roleCodes.map((code) => ROLE_DISPLAY_LABELS[code] ?? code);
}
