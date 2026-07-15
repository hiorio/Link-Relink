import type { ItemType, Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { ItemService } from '../items/item.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { CreateUserLinkDto } from './user-links.dto';
import { presentUserLink } from './link.presenter';
import { LinkService } from './link.service';

type FakeContent = { id: string; normalizedUrl: string; domain: string };
type FakeItem = {
  id: string;
  userId: string;
  itemType: ItemType;
  status: 'UNREAD' | 'LATER' | 'IN_PROGRESS' | 'COMPLETED' | 'ARCHIVED' | 'DELETED';
  source: string;
  savedAt: Date;
  completedAt: Date | null;
  archivedAt: Date | null;
  deletedAt: Date | null;
};
type FakeUserLink = { id: string; userId: string; contentId: string; originalUrl: string };
type FakeSaveRequest = {
  userId: string;
  userLinkId: string;
  clientRequestId: string;
  duplicate: boolean;
};

class FakePrisma {
  contents: FakeContent[] = [];
  items: FakeItem[] = [];
  userLinks: FakeUserLink[] = [];
  saveRequests: FakeSaveRequest[] = [];

  content = {
    upsert: async ({ where, create }: { where: { normalizedUrl: string }; create: Omit<FakeContent, 'id'> }) => {
      const existing = this.contents.find((entry) => entry.normalizedUrl === where.normalizedUrl);
      if (existing) return existing;
      const content = { id: `content-${this.contents.length + 1}`, ...create };
      this.contents.push(content);
      return content;
    },
  };

  item = {
    create: async ({ data }: { data: Pick<FakeItem, 'userId' | 'itemType' | 'source' | 'savedAt'> }) => {
      const item: FakeItem = {
        id: `item-${this.items.length + 1}`,
        ...data,
        status: 'UNREAD',
        completedAt: null,
        archivedAt: null,
        deletedAt: null,
      };
      this.items.push(item);
      return item;
    },
    delete: async ({ where }: { where: { id: string } }) => {
      const index = this.items.findIndex((entry) => entry.id === where.id);
      const [deleted] = this.items.splice(index, 1);
      return deleted;
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<Pick<FakeItem, 'status' | 'completedAt' | 'archivedAt' | 'deletedAt'>>;
    }) => {
      const item = this.items.find((entry) => entry.id === where.id);
      if (!item) throw new Error('missing item');
      Object.assign(item, data);
      return item;
    },
  };

  userLink = {
    findUnique: async ({ where }: { where: { userId_contentId: { userId: string; contentId: string } } }) =>
      this.userLinks.find(
        (entry) =>
          entry.userId === where.userId_contentId.userId &&
          entry.contentId === where.userId_contentId.contentId,
      ) ?? null,
    findFirst: async ({ where }: { where: { id: string; item: { is: { userId: string } } } }) => {
      const link = this.userLinks.find((entry) => entry.id === where.id);
      const item = this.items.find((entry) => entry.id === where.id);
      return link && item?.userId === where.item.is.userId && item.deletedAt === null ? link : null;
    },
    upsert: async ({
      where,
      create,
    }: {
      where: { userId_contentId: { userId: string; contentId: string } };
      create: FakeUserLink;
    }) => {
      const existing = this.userLinks.find(
        (entry) =>
          entry.userId === where.userId_contentId.userId &&
          entry.contentId === where.userId_contentId.contentId,
      );
      if (existing) return existing;
      this.userLinks.push(create);
      return create;
    },
  };

  saveRequest = {
    findUnique: async ({ where }: { where: { userId_clientRequestId: { userId: string; clientRequestId: string } } }) => {
      const request = this.saveRequests.find(
        (entry) =>
          entry.userId === where.userId_clientRequestId.userId &&
          entry.clientRequestId === where.userId_clientRequestId.clientRequestId,
      );
      if (!request) return null;
      return { ...request, userLink: this.userLinks.find((entry) => entry.id === request.userLinkId) };
    },
    create: async ({ data }: { data: FakeSaveRequest }) => {
      this.saveRequests.push(data);
      return data;
    },
  };

  async $transaction<T>(callback: (transaction: FakePrisma) => Promise<T>): Promise<T> {
    return callback(this);
  }
}

const userA = '6ab741f9-264e-4a7f-a52a-d2309fb38b05';
const userB = 'd791d85f-c81e-42ea-b332-c1c172513ac3';

function request(clientRequestId: string): CreateUserLinkDto {
  return {
    url: 'https://example.com/article?utm_source=test',
    clientRequestId,
    source: 'in_app',
    sharedAt: '2026-07-15T01:00:00.000Z',
  };
}

function services() {
  const fake = new FakePrisma();
  const prisma = fake as unknown as PrismaService;
  const items = new ItemService(prisma);
  return { fake, items, links: new LinkService(prisma, items) };
}

describe('LinkService', () => {
  it('기존 응답 ID를 유지하고 LINK Item과 1:1로 생성한다', async () => {
    const { fake, links } = services();
    const result = await links.create(userA, request('4ec7e02a-9832-43d2-9d76-774188601f38'));

    expect(result.itemId).toBe(result.userLinkId);
    expect(fake.items).toHaveLength(1);
    expect(fake.items[0]).toMatchObject({ id: result.userLinkId, itemType: 'LINK' });
    expect(fake.userLinks[0]?.id).toBe(fake.items[0]?.id);
  });

  it('동일 clientRequestId와 동일 사용자 링크 재저장에서 UserLink를 하나만 유지한다', async () => {
    const { fake, links } = services();
    const dto = request('4ec7e02a-9832-43d2-9d76-774188601f38');
    const first = await links.create(userA, dto);
    const replay = await links.create(userA, dto);
    const duplicate = await links.create(userA, request('c6da0660-24a3-4d32-92fa-36de627e5471'));

    expect(replay).toMatchObject({ userLinkId: first.userLinkId, duplicate: true });
    expect(duplicate).toMatchObject({ userLinkId: first.userLinkId, duplicate: true });
    expect(fake.items).toHaveLength(1);
    expect(fake.userLinks).toHaveLength(1);
  });

  it('동일 Content를 여러 사용자의 Item이 재사용한다', async () => {
    const { fake, links } = services();
    const first = await links.create(userA, request('c6da0660-24a3-4d32-92fa-36de627e5471'));
    const second = await links.create(userB, request('3d2cb20d-6fe4-4aef-a2d1-c1869d3b1d39'));

    expect(first.contentId).toBe(second.contentId);
    expect(fake.contents).toHaveLength(1);
    expect(fake.items).toHaveLength(2);
    expect(fake.userLinks).toHaveLength(2);
  });
});

describe('ItemService', () => {
  it.each(['NOTE', 'IMAGE', 'FILE'] as const)('%s 생성은 현재 거부한다', (itemType) => {
    const { fake, items } = services();
    expect(() =>
      items.create(fake as unknown as Prisma.TransactionClient, {
        userId: userA,
        itemType,
        source: 'test',
        savedAt: new Date(),
      }),
    ).toThrow('not supported yet');
  });

  it('완료와 보관 상태를 Item에 기록한다', async () => {
    const { fake, items, links } = services();
    const link = await links.create(userA, request('4ec7e02a-9832-43d2-9d76-774188601f38'));

    await items.updateLinkStatus(userA, link.itemId, 'COMPLETED');
    expect(fake.items[0]).toMatchObject({ status: 'COMPLETED' });
    expect(fake.items[0]?.completedAt).toBeInstanceOf(Date);

    await items.updateLinkStatus(userA, link.itemId, 'ARCHIVED');
    expect(fake.items[0]).toMatchObject({ status: 'ARCHIVED' });
    expect(fake.items[0]?.archivedAt).toBeInstanceOf(Date);
  });
});

describe('API compatibility presenter', () => {
  it('기존 링크 필드와 ID를 유지하면서 itemId만 추가한다', () => {
    const now = new Date('2026-07-15T01:00:00.000Z');
    const record: Parameters<typeof presentUserLink>[0] = {
      id: '4ec7e02a-9832-43d2-9d76-774188601f38',
      userId: userA,
      contentId: 'd791d85f-c81e-42ea-b332-c1c172513ac3',
      originalUrl: 'https://example.com/article',
      item: {
        id: '4ec7e02a-9832-43d2-9d76-774188601f38',
        userId: userA,
        itemType: 'LINK',
        status: 'UNREAD',
        source: 'in_app',
        savedAt: now,
        lastOpenedAt: null,
        completedAt: null,
        archivedAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      content: {
        normalizedUrl: 'https://example.com/article',
        domain: 'example.com',
        title: null,
        imageUrl: null,
        analysisStatus: 'QUEUED',
      },
    };

    expect(presentUserLink(record)).toMatchObject({
      id: record.id,
      userLinkId: record.id,
      itemId: record.id,
      contentId: record.contentId,
      originalUrl: record.originalUrl,
      status: 'UNREAD',
      savedAt: now,
    });
  });
});
