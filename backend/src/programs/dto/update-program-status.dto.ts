import { IsEnum } from 'class-validator';

import { PROGRAM_STATUSES, type ProgramStatus } from '../schemas/program.schema';

export class UpdateProgramStatusDto {
  @IsEnum(PROGRAM_STATUSES, {
    message: 'Trạng thái chương trình không hợp lệ (DRAFT, ACTIVE, INACTIVE).',
  })
  status!: ProgramStatus;
}
