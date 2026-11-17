import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import type { AuthUser } from '../auth/auth.types';
import { AuthUserEntity } from '../auth/schemas/auth-user.schema';
import { ProgramEnrollmentEntity } from '../enrollments/schemas/program-enrollment.schema';
import { ProgramEntity } from '../programs/schemas/program.schema';
import type { ChatPeer } from './chat.types';

type ChatAccount = Pick<
  AuthUserEntity,
  'name' | 'institutionalEmail' | 'role' | 'status' | 'programIds'
> & {
  _id: Types.ObjectId;
};

const ACCOUNT_FIELDS = 'name institutionalEmail role status programIds';

@Injectable()
export class ChatDirectoryService {
  constructor(
    @InjectModel(AuthUserEntity.name) private readonly users: Model<AuthUserEntity>,
    @InjectModel(ProgramEnrollmentEntity.name)
    private readonly enrollments: Model<ProgramEnrollmentEntity>,
    @InjectModel(ProgramEntity.name) private readonly programs: Model<ProgramEntity>,
  ) {}

  async list(user: AuthUser): Promise<ChatPeer[]> {
    const own = await this.account(user.id);
    if (own.role === 'STUDENT') {
      const programIds = await this.studentPrograms(user.id);
      const [staff, programs] = await Promise.all([
        this.users
          .find({
            status: 'ACTIVE',
            role: 'KSTN_PROGRAM_COORDINATOR',
            programIds: { $in: programIds },
          })
          .select(ACCOUNT_FIELDS)
          .sort({ name: 1 })
          .lean()
          .exec(),
        this.programs
          .find({ _id: { $in: programIds } })
          .select('name')
          .lean()
          .exec(),
      ]);
      return staff.map((account) =>
        this.toPeer(
          account,
          true,
          programs
            .filter((program) => account.programIds.includes(program._id))
            .map((program) => program.name),
        ),
      );
    }

    // Staff can start with colleagues; coordinators can also reach their active students.
    const studentIds =
      own.role === 'KSTN_PROGRAM_COORDINATOR'
        ? await this.enrollments
            .distinct('studentId', { status: 'ACTIVE', programId: { $in: own.programIds } })
            .exec()
        : [];
    const accounts = await this.users
      .find({
        _id: { $ne: user.id },
        status: 'ACTIVE',
        $or: [{ role: { $ne: 'STUDENT' } }, { _id: { $in: studentIds } }],
      })
      .select(ACCOUNT_FIELDS)
      .sort({ name: 1 })
      .lean()
      .exec();
    return accounts.map((account) => this.toPeer(account, true));
  }

  async peer(user: AuthUser, peerId: string): Promise<ChatPeer> {
    if (peerId === user.id) {
      throw new ForbiddenException('Không thể nhắn tin cho chính mình.');
    }
    const [own, other] = await Promise.all([this.account(user.id), this.account(peerId)]);
    return this.toPeer(other, await this.canMessage(own, other));
  }

  async requireRecipient(user: AuthUser, peerId: string): Promise<ChatPeer> {
    const peer = await this.peer(user, peerId);
    if (!peer.canMessage) {
      throw new ForbiddenException(
        'Tài khoản không hoạt động hoặc không còn được phân công chương trình của bạn.',
      );
    }
    return peer;
  }

  private async account(id: string): Promise<ChatAccount> {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    const account = await this.users.findById(id).select(ACCOUNT_FIELDS).lean().exec();
    if (!account) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }
    return account;
  }

  private studentPrograms(studentId: string): Promise<string[]> {
    return this.enrollments.distinct('programId', { studentId, status: 'ACTIVE' }).exec();
  }

  private async canMessage(first: ChatAccount, second: ChatAccount): Promise<boolean> {
    if (first.status !== 'ACTIVE' || second.status !== 'ACTIVE') {
      return false;
    }
    if (first.role !== 'STUDENT' && second.role !== 'STUDENT') {
      return true;
    }
    const student = first.role === 'STUDENT' ? first : second;
    const staff = first.role === 'STUDENT' ? second : first;
    if (staff.role !== 'KSTN_PROGRAM_COORDINATOR') {
      return false;
    }
    const enrolled = await this.studentPrograms(student._id.toString());
    return staff.programIds.some((id) => enrolled.includes(id));
  }

  private toPeer(account: ChatAccount, canMessage: boolean, programNames: string[] = []): ChatPeer {
    return {
      id: account._id.toString(),
      name: account.name,
      email: account.institutionalEmail,
      role: account.role,
      canMessage,
      programNames,
    };
  }
}
