import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ItemService } from '../items/item.service';
import { LinkService } from './link.service';
import { UserLinksController } from './user-links.controller';
import { UserLinksService } from './user-links.service';

@Module({
  imports: [AuthModule],
  controllers: [UserLinksController],
  providers: [ItemService, LinkService, UserLinksService],
})
export class UserLinksModule {}
