import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CreateUserLinkDto, ListUserLinksDto, UpdateUserLinkDto } from './user-links.dto';
import { UserLinksService } from './user-links.service';

@ApiTags('user-links')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('v1/user-links')
export class UserLinksController {
  constructor(private readonly userLinks: UserLinksService) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateUserLinkDto) {
    return this.userLinks.create(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: ListUserLinksDto) {
    return this.userLinks.list(user.userId, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.userLinks.get(user.userId, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserLinkDto,
  ) {
    return this.userLinks.update(user.userId, id, dto);
  }

  @Delete(':id')
  delete(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.userLinks.delete(user.userId, id);
  }
}
