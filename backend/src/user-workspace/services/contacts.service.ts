import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { v7 as uuidv7 } from 'uuid';

import type { AuthUser } from '../../auth/auth.types';
import { AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import type { CreateContactDto } from '../dto/contact.dto';
import { type EmbeddedUserContact, UserWorkspaceEntity } from '../schemas/user-workspace.schema';
import {
  type ContactsResponse,
  type PersonalContactResponse,
  WORKSPACE_LIMITS,
} from '../user-workspace.types';
import { appendWorkspaceItem, removeWorkspaceItem } from './workspace-store';

export const SYSTEM_CONTACT_ROLES = [
  'KSTN_PROGRAM_COORDINATOR',
  'FACULTY_ADMINISTRATOR',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'MAJOR_HEAD',
] as const;

function toContactResponse(doc: EmbeddedUserContact): PersonalContactResponse {
  return {
    id: doc._id,
    name: doc.name,
    email: doc.email ?? null,
    phone: doc.phone ?? null,
    role: doc.role ?? null,
    department: doc.department ?? null,
  };
}

@Injectable()
export class ContactsService {
  constructor(
    @InjectModel(UserWorkspaceEntity.name)
    private readonly workspaces: Model<UserWorkspaceEntity>,
    @InjectModel(AuthUserEntity.name)
    private readonly users: Model<AuthUserEntity>,
  ) {}

  async list(user: AuthUser, q?: string): Promise<ContactsResponse> {
    const term = q?.trim();
    const rx = term ? new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
    const [system, workspace] = await Promise.all([
      this.users
        .find({
          _id: { $ne: user.id },
          status: 'ACTIVE',
          role: { $in: SYSTEM_CONTACT_ROLES },
          ...(rx ? { $or: [{ name: rx }, { institutionalEmail: rx }] } : {}),
        })
        .select('name institutionalEmail role')
        .sort({ name: 1 })
        .limit(50)
        .lean()
        .exec(),
      this.workspaces.findOne({ userId: user.id }).select('contacts').lean().exec(),
    ]);

    const personal = (workspace?.contacts ?? [])
      .filter(
        (contact) =>
          !rx || rx.test(contact.name) || Boolean(contact.email && rx.test(contact.email)),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, WORKSPACE_LIMITS.contacts);

    return {
      system: system.map((doc) => ({
        id: doc._id.toString(),
        name: doc.name,
        email: doc.institutionalEmail,
        role: doc.role,
      })),
      personal: personal.map(toContactResponse),
    };
  }

  async create(user: AuthUser, dto: CreateContactDto): Promise<PersonalContactResponse> {
    const now = new Date();
    const item: EmbeddedUserContact = {
      _id: uuidv7(),
      name: dto.name.trim(),
      email: dto.email?.trim() ?? null,
      phone: dto.phone?.trim() ?? null,
      role: dto.role?.trim() ?? null,
      department: dto.department?.trim() ?? null,
      createdAt: now,
      updatedAt: now,
    };

    await appendWorkspaceItem(
      this.workspaces,
      user.id,
      'contacts',
      WORKSPACE_LIMITS.contacts,
      'Chỉ lưu tối đa 200 liên hệ.',
      item,
    );

    return toContactResponse(item);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    await removeWorkspaceItem(this.workspaces, user.id, 'contacts', id, 'Không tìm thấy liên hệ.');
  }
}
