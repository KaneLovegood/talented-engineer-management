import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SubmitCycleProposalDto {
  @ApiPropertyOptional({
    description: 'Danh sách ID hồ sơ được đề xuất trúng tuyển theo Phụ lục 2',
    example: ['0192e212-32b0-7111-9a72-730ffc862bc3'],
    type: [String],
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  candidateIds?: string[];

  @ApiPropertyOptional({
    description: 'Ý kiến, giải trình hoặc ghi chú của Đơn vị đào tạo khi trình dự thảo',
    example: 'Kính trình Phòng Đào tạo thẩm định danh sách 40 sinh viên đạt điểm chuẩn.',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class ForwardCycleProposalDto {
  @ApiPropertyOptional({
    description: 'Ý kiến thẩm định của Phòng Đào tạo trước khi trình Ban Giám hiệu',
    example: 'Phòng Đào tạo đã thẩm định hồ sơ, các tiêu chuẩn và chỉ tiêu phù hợp quy chế.',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

export enum RectorDecisionAction {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
}

export class DecideCycleProposalDto {
  @ApiProperty({
    description:
      'Quyết định của Ban Giám hiệu: Phê duyệt (APPROVE) hoặc Yêu cầu rà soát lại (REJECT)',
    enum: RectorDecisionAction,
    example: RectorDecisionAction.APPROVE,
  })
  @IsEnum(RectorDecisionAction)
  @IsNotEmpty()
  action!: RectorDecisionAction;

  @ApiPropertyOptional({
    description: 'Số quyết định phê duyệt (bắt buộc khi APPROVE)',
    example: '242/QĐ-ĐHCN',
  })
  @IsString()
  @IsOptional()
  decisionNo?: string;

  @ApiPropertyOptional({
    description: 'Ngày ký quyết định',
    example: '2025-07-24',
  })
  @IsString()
  @IsOptional()
  decisionDate?: string;

  @ApiPropertyOptional({
    description: 'Họ tên hoặc chức danh người ký (vd: Hiệu trưởng)',
    example: 'TS. Phan Hồng Hải',
  })
  @IsString()
  @IsOptional()
  signerName?: string;

  @ApiPropertyOptional({
    description: 'Ý kiến / chỉ đạo của Ban Giám hiệu',
    example: 'Đồng ý phê duyệt danh sách sinh viên trúng tuyển như dự thảo.',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}

export class ReturnCycleProposalResultDto {
  @ApiPropertyOptional({
    description: 'Ý kiến, ghi chú của Phòng Đào tạo khi trả kết quả cho đơn vị',
    example: 'Phòng Đào tạo trả kết quả theo phê duyệt của Ban Giám hiệu.',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}
