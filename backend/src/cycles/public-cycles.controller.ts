import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../auth/decorators/public.decorator';
import { PublicCyclesService } from './services/public-cycles.service';

@ApiTags('Public Admission Bulletin')
@Controller('program-cycles/public')
export class PublicCyclesController {
  constructor(private readonly publicCyclesService: PublicCyclesService) {}

  @Public()
  @Get('active')
  @ApiOperation({ summary: 'Danh sách đợt xét tuyển mới nhất đang diễn ra (công khai)' })
  listLatestActive() {
    return this.publicCyclesService.listLatestActiveCycles();
  }
}
