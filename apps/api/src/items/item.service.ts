import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { ItemStatus, ItemType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface CreateItemInput {
  userId: string;
  itemType: ItemType;
  source: string;
  savedAt: Date;
}

@Injectable()
export class ItemService {
  constructor(private readonly prisma: PrismaService) {}

  create(transaction: Prisma.TransactionClient, input: CreateItemInput) {
    if (input.itemType !== 'LINK') {
      throw new BadRequestException(`${input.itemType} items are not supported yet`);
    }
    return transaction.item.create({ data: input });
  }

  async updateLinkStatus(userId: string, itemId: string, status: ItemStatus) {
    await this.requireOwnedLink(userId, itemId);
    const now = new Date();
    await this.prisma.item.update({
      where: { id: itemId },
      data: {
        status,
        ...(status === 'COMPLETED' ? { completedAt: now } : {}),
        ...(status === 'ARCHIVED' ? { archivedAt: now } : {}),
      },
    });
  }

  async deleteLink(userId: string, itemId: string): Promise<void> {
    await this.requireOwnedLink(userId, itemId);
    await this.prisma.item.update({
      where: { id: itemId },
      data: { status: 'DELETED', deletedAt: new Date() },
    });
  }

  async requireOwnedLink(userId: string, itemId: string) {
    const link = await this.prisma.userLink.findFirst({
      where: {
        id: itemId,
        item: { is: { userId, itemType: 'LINK', deletedAt: null } },
      },
    });
    if (!link) throw new NotFoundException('Link not found');
    return link;
  }
}
