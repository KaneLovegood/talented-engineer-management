import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';

import type { AuthUser } from '../../auth/auth.types';
import { AuthUserEntity } from '../../auth/schemas/auth-user.schema';
import { NotFoundDomainError } from '../../common/errors/domain.error';
import { ErrorCode } from '../../common/errors/error-code';
import type { CreateContactDto } from '../dto/contact.dto';
import { UserContactEntity } from '../schemas/user-contact.schema';
import {
  type ContactsResponse,
  type PersonalContactResponse,
  WORKSPACE_LIMITS,
} from '../user-workspace.types';
import { createWithinQuota } from './workspace-quota';

export const SYSTEM_CONTACT_ROLES = [
  'KSTN_PROGRAM_COORDINATOR',
  'FACULTY_ADMINISTRATOR',
  'ACADEMIC_AFFAIRS_REPRESENTATIVE',
  'MAJOR_HEAD',
] as const;

function toContactResponse(doc: UserContactEntity): PersonalContactResponse {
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
    @InjectModel(UserContactEntity.name) private readonly contacts: Model<UserContactEntity>,
    @InjectModel(AuthUserEntity.name) private readonly users: Model<AuthUserEntity>,
  ) {}

  async list(user: AuthUser, q?: string): Promise<ContactsResponse> {
    const term = q?.trim();
    const rx = term ? new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
    const [system, personal] = await Promise.all([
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
      this.contacts
        .find({
          userId: user.id,
          ...(rx ? { $or: [{ name: rx }, { email: rx }] } : {}),
        })
        .sort({ name: 1 })
        .limit(WORKSPACE_LIMITS.contacts)
        .lean()
        .exec(),
    ]);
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
    const doc = await createWithinQuota(
      this.contacts,
      user.id,
      WORKSPACE_LIMITS.contacts,
      'Chỉ lưu tối đa 200 liên hệ.',
      {
        name: dto.name,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        role: dto.role ?? null,
        department: dto.department ?? null,
      },
    );
    return toContactResponse(doc);
  }

  async remove(user: AuthUser, id: string): Promise<void> {
    const result = await this.contacts.deleteOne({ _id: id, userId: user.id }).exec();
    if (!result.deletedCount) {
      throw new NotFoundDomainError(ErrorCode.NOT_FOUND, 'Không tìm thấy liên hệ.');
    }
  }
}
