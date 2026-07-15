import type { CreateUserLinkResponse } from '@link-reminder/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  LocalLinkRepository,
  PendingLinkRecord,
  RemoteLinkRecord,
} from './repository';
import { DefaultLocalLinkSaveService, extractHttpUrl } from './save-service';
import type { LocalLinkCard, PendingOutboxItem } from './types';

vi.mock('expo-crypto', () => ({
  randomUUID: () => '4ec7e02a-9832-43d2-9d76-774188601f38',
}));

class MemoryRepository implements LocalLinkRepository {
  records: PendingOutboxItem[] = [];
  cards: LocalLinkCard[] = [];
  nextId = 1;

  async initialize() {}
  async recoverInterruptedSyncs() {}

  async savePending(record: PendingLinkRecord) {
    const localId = this.nextId++;
    const card: LocalLinkCard = {
      cacheId: `local:${localId}`,
      localId,
      userLinkId: null,
      contentId: null,
      originalUrl: record.url,
      normalizedUrl: null,
      domain: record.domain,
      title: null,
      status: 'UNREAD',
      savedAt: record.sharedAt,
      syncStatus: 'PENDING',
    };
    this.records.push({
      localId,
      clientRequestId: record.clientRequestId,
      itemType: record.itemType,
      url: record.url,
      source: record.source,
      sharedAt: record.sharedAt,
      retryCount: 0,
    });
    this.cards.push(card);
    return { localId, card };
  }

  async listRecent() { return this.cards; }
  async listPending() { return this.records; }
  async markSyncing() {}
  async markSynced(_id: number, _response: CreateUserLinkResponse) {}
  async markRetry() {}
  async markFailed() {}
  async upsertRemote(_record: RemoteLinkRecord) {}
}

describe('DefaultLocalLinkSaveService', () => {
  let repository: MemoryRepository;

  beforeEach(() => {
    repository = new MemoryRepository();
  });

  it('네트워크 없이 Outbox와 임시 카드를 즉시 만든다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const service = new DefaultLocalLinkSaveService({
      repository,
      createId: () => '4ec7e02a-9832-43d2-9d76-774188601f38',
      now: () => new Date('2026-07-15T01:00:00.000Z'),
      monotonicNow: vi.fn().mockReturnValueOnce(10).mockReturnValueOnce(14),
    });

    const result = await service.save({ rawValue: 'https://example.com/article', source: 'in_app' });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(repository.records).toHaveLength(1);
    expect(repository.records[0]?.itemType).toBe('LINK');
    expect(result.durationMs).toBe(4);
    expect(result.card).toMatchObject({
      originalUrl: 'https://example.com/article',
      syncStatus: 'PENDING',
      title: null,
    });
    fetchSpy.mockRestore();
  });

  it('공유 텍스트에서 URL만 추출한다', () => {
    expect(extractHttpUrl('읽어보기 https://example.com/post?x=1.')).toMatchObject({
      hostname: 'example.com',
      pathname: '/post',
    });
  });

  it('HTTP가 아닌 입력은 저장하지 않는다', async () => {
    const service = new DefaultLocalLinkSaveService({ repository });
    await expect(service.save({ rawValue: 'file:///secret', source: 'in_app' })).rejects.toThrow();
    expect(repository.records).toHaveLength(0);
  });
});
