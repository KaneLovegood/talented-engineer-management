import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import type { AuthUser } from '../../auth/auth.types';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { AccessTokenGuard } from '../../auth/guards/access-token.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { ContactsQueryDto, CreateContactDto } from '../dto/contact.dto';
import { ContactsService } from '../services/contacts.service';
import type { ContactsResponse, PersonalContactResponse } from '../user-workspace.types';

@ApiTags('User workspace')
@ApiBearerAuth('bearer-auth')
@UseGuards(AccessTokenGuard, RolesGuard)
@Controller('user-workspace/contacts')
export class ContactsController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ContactsQueryDto): Promise<ContactsResponse> {
    return this.contacts.list(user, query.q);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateContactDto,
  ): Promise<PersonalContactResponse> {
    return this.contacts.create(user, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.contacts.remove(user, id);
  }
}
