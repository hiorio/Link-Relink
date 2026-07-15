import { Injectable, NotFoundException } from '@nestjs/common';
import { ItemService } from '../items/item.service';
import type { CreateUserLinkDto, ListUserLinksDto, UpdateUserLinkDto } from './user-links.dto';
import { LinkService } from './link.service';

@Injectable()
export class UserLinksService {
  constructor(
    private readonly links: LinkService,
    private readonly items: ItemService,
  ) {}

  create(userId: string, dto: CreateUserLinkDto) {
    return this.links.create(userId, dto);
  }

  list(userId: string, query: ListUserLinksDto) {
    return this.links.list(userId, query);
  }

  async get(userId: string, id: string) {
    const link = await this.links.get(userId, id);
    if (!link) throw new NotFoundException('Link not found');
    return link;
  }

  async update(userId: string, id: string, dto: UpdateUserLinkDto) {
    await this.items.updateLinkStatus(userId, id, dto.status);
    return this.get(userId, id);
  }

  async delete(userId: string, id: string) {
    await this.items.deleteLink(userId, id);
    return { id, userLinkId: id, itemId: id, deleted: true };
  }
}
