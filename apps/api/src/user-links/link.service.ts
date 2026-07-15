import { Injectable } from '@nestjs/common';
import type { CreateUserLinkResponse } from '@link-reminder/shared';
import { normalizeUrl } from '@link-reminder/shared';
import type { Prisma } from '@prisma/client';
import { ItemService } from '../items/item.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateUserLinkDto, ListUserLinksDto } from './user-links.dto';
import { presentUserLink, userLinkInclude } from './link.presenter';

@Injectable()
export class LinkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly items: ItemService,
  ) {}

  async create(userId: string, dto: CreateUserLinkDto): Promise<CreateUserLinkResponse> {
    const previous = await this.findRequest(userId, dto.clientRequestId);
    if (previous) return { ...previous, duplicate: true };

    const normalizedUrl = normalizeUrl(dto.url);
    const domain = new URL(normalizedUrl).hostname;

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const content = await transaction.content.upsert({
          where: { normalizedUrl },
          update: {},
          create: { normalizedUrl, domain },
        });
        const existingLink = await transaction.userLink.findUnique({
          where: { userId_contentId: { userId, contentId: content.id } },
        });

        let userLink = existingLink;
        let duplicate = existingLink !== null;
        if (!userLink) {
          const item = await this.items.create(transaction, {
            userId,
            itemType: 'LINK',
            source: dto.source,
            savedAt: new Date(dto.sharedAt),
          });
          userLink = await transaction.userLink.upsert({
            where: { userId_contentId: { userId, contentId: content.id } },
            update: {},
            create: {
              id: item.id,
              userId,
              contentId: content.id,
              originalUrl: dto.url,
            },
          });
          if (userLink.id !== item.id) {
            duplicate = true;
            await transaction.item.delete({ where: { id: item.id } });
          }
        }

        await transaction.saveRequest.create({
          data: {
            userId,
            userLinkId: userLink.id,
            clientRequestId: dto.clientRequestId,
            duplicate,
          },
        });
        return {
          userLinkId: userLink.id,
          itemId: userLink.id,
          contentId: content.id,
          duplicate,
          analysisStatus: 'QUEUED' as const,
        };
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        const raced = await this.findRequest(userId, dto.clientRequestId);
        if (raced) return { ...raced, duplicate: true };
      }
      throw error;
    }
  }

  async list(userId: string, query: ListUserLinksDto) {
    const take = query.limit + 1;
    const where: Prisma.UserLinkWhereInput = {
      userId,
      item: {
        is: {
          userId,
          itemType: 'LINK',
          deletedAt: null,
          ...(query.status ? { status: query.status } : {}),
        },
      },
    };
    const links = await this.prisma.userLink.findMany({
      where,
      include: userLinkInclude,
      orderBy: [{ item: { savedAt: 'desc' } }, { id: 'desc' }],
      take,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const hasNextPage = links.length > query.limit;
    const page = hasNextPage ? links.slice(0, query.limit) : links;
    return {
      items: page.map(presentUserLink),
      nextCursor: hasNextPage ? (page.at(-1)?.id ?? null) : null,
    };
  }

  async get(userId: string, id: string) {
    const link = await this.prisma.userLink.findFirst({
      where: { id, item: { is: { userId, itemType: 'LINK', deletedAt: null } } },
      include: userLinkInclude,
    });
    if (!link) return null;
    return presentUserLink(link);
  }

  private async findRequest(userId: string, clientRequestId: string) {
    const request = await this.prisma.saveRequest.findUnique({
      where: { userId_clientRequestId: { userId, clientRequestId } },
      include: { userLink: true },
    });
    if (!request) return null;
    return {
      userLinkId: request.userLinkId,
      itemId: request.userLinkId,
      contentId: request.userLink.contentId,
      duplicate: request.duplicate,
      analysisStatus: 'QUEUED' as const,
    };
  }
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}
