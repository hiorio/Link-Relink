import type { Prisma } from '@prisma/client';

export const userLinkInclude = {
  item: true,
  content: {
    select: {
      normalizedUrl: true,
      domain: true,
      title: true,
      imageUrl: true,
      analysisStatus: true,
    },
  },
} satisfies Prisma.UserLinkInclude;

type UserLinkRecord = Prisma.UserLinkGetPayload<{ include: typeof userLinkInclude }>;

export function presentUserLink(link: UserLinkRecord) {
  return {
    id: link.id,
    userLinkId: link.id,
    itemId: link.item.id,
    userId: link.item.userId,
    contentId: link.contentId,
    originalUrl: link.originalUrl,
    itemType: link.item.itemType,
    status: link.item.status,
    source: link.item.source,
    savedAt: link.item.savedAt,
    lastOpenedAt: link.item.lastOpenedAt,
    completedAt: link.item.completedAt,
    archivedAt: link.item.archivedAt,
    deletedAt: link.item.deletedAt,
    createdAt: link.item.createdAt,
    updatedAt: link.item.updatedAt,
    content: link.content,
  };
}
