import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { CalendarRangeQueryDto, CreateEventDto, UpdateEventDto } from '../dto/calendar.dto';
import { CalendarService } from '../services/calendar.service';
import type { CalendarItemResponse } from '../user-workspace.types';

@ApiTags('User workspace')
@ApiBearerAuth('bearer-auth')
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('user-workspace')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get('calendar')
  async list(
    @CurrentUser() user: AuthUser,
    @Query() query: CalendarRangeQueryDto,
  ): Promise<{ items: CalendarItemResponse[] }> {
    const items = await this.calendar.listRange(user, new Date(query.from), new Date(query.to));
    return { items };
  }

  @Post('events')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateEventDto,
  ): Promise<CalendarItemResponse> {
    return this.calendar.createEvent(user, dto);
  }

  @Patch('events/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateEventDto,
  ): Promise<CalendarItemResponse> {
    return this.calendar.updateEvent(user, id, dto);
  }

  @Delete('events/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.calendar.removeEvent(user, id);
  }
}
