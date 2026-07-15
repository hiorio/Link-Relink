import type { AnonymousAuthClient } from '../auth/anonymous-auth';
import type {
  LocalLinkRepository,
  PendingLinkRecord,
  RemoteLinkRecord,
} from '../local/repository';
import type { LocalLinkCard, PendingOutboxItem } from '../local/types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CreateUserLinkResponse } from '@link-reminder/shared';
import { OutboxSyncService } from './outbox-sync-service';

class SyncRepository implements LocalLinkRepository {
  item: PendingOutboxItem = {
    localId: 1,
    clientRequestId: '4ec7e02a-9832-43d2-9d76-774188601f38',
    itemType: 'LINK',
    url: 'https://example.com/article',
    source: 'in_app',
    sharedAt: '2026-07-15T01:00:00.000Z',
    retryCount: 0,
  };
  state: LocalLinkCard['syncStatus'] = 'PENDING';
  retryError: string | null = null;
  response: CreateUserLinkResponse | null = null;

  async initialize() {}
  async recoverInterruptedSyncs() { if (this.state === 'SYNCING') this.state = 'PENDING'; }
  async savePending(_record: PendingLinkRecord): Promise<{ localId: number; card: LocalLinkCard }> { throw new Error('unused'); }
  async listRecent() { return []; }
  async listPending() { return this.state === 'PENDING' ? [this.item] : []; }
  async markSyncing() { this.state = 'SYNCING'; }
  async markSynced(_id: number, response: CreateUserLinkResponse) { this.state = 'SYNCED'; this.response = response; }
  async markRetry(_id: number, errorCode: string) { this.state = 'PENDING'; this.retryError = errorCode; }
  async markFailed(_id: number, errorCode: string) { this.state = 'FAILED'; this.retryError = errorCode; }
  async upsertRemote(_record: RemoteLinkRecord) {}
}

const auth = {
  getAccessToken: vi.fn().mockResolvedValue('access'),
  refreshAccessToken: vi.fn().mockResolvedValue('refreshed'),
} as unknown as AnonymousAuthClient;

describe('OutboxSyncService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('네트워크 실패 후 PENDING을 유지한다', async () => {
    const repository = new SyncRepository();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));

    const result = await new OutboxSyncService(repository, auth).syncPending();

    expect(result).toMatchObject({ attempted: 1, pending: 1, synced: 0 });
    expect(repository.state).toBe('PENDING');
    expect(repository.retryError).toBe('NETWORK_ERROR');
  });

  it('성공하면 서버 ID를 매핑하고 SYNCED로 전이한다', async () => {
    const repository = new SyncRepository();
    const response: CreateUserLinkResponse = {
      userLinkId: '965bf44f-05ba-4d0f-9628-caa05bd8436e',
      itemId: '965bf44f-05ba-4d0f-9628-caa05bd8436e',
      contentId: 'f86fc9e9-9460-450c-9fd3-2c267e6af98a',
      duplicate: false,
      analysisStatus: 'QUEUED',
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(response), { status: 201 })));

    const result = await new OutboxSyncService(repository, auth).syncPending();

    expect(result.synced).toBe(1);
    expect(repository.state).toBe('SYNCED');
    expect(repository.response).toEqual(response);
  });

  it('구현되지 않은 Item 유형은 네트워크를 호출하지 않고 FAILED 처리한다', async () => {
    const repository = new SyncRepository();
    repository.item.itemType = 'NOTE';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await new OutboxSyncService(repository, auth).syncPending();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.failed).toBe(1);
    expect(repository.state).toBe('FAILED');
    expect(repository.retryError).toBe('UNSUPPORTED_NOTE');
  });

  it('앱 재실행 시 중단된 SYNCING을 PENDING으로 복구한다', async () => {
    const repository = new SyncRepository();
    repository.state = 'SYNCING';
    await repository.recoverInterruptedSyncs();
    expect(repository.state).toBe('PENDING');
  });
});
