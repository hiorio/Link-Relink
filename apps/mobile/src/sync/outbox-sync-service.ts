import type { UserLinkStatus } from '@link-reminder/shared';
import type { AnonymousAuthClient } from '../auth/anonymous-auth';
import type { LocalLinkRepository, RemoteLinkRecord } from '../local/repository';
import type { SyncSummary } from '../local/types';
import type { ItemSyncHandler } from './item-sync-handler';
import { LinkItemSyncHandler } from './link-item-sync-handler';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

type RemoteListResponse = {
  items: Array<{
    id: string;
    contentId: string;
    originalUrl: string;
    status: UserLinkStatus;
    savedAt: string;
    content: {
      normalizedUrl: string;
      domain: string;
      title: string | null;
    };
  }>;
  nextCursor: string | null;
};

export class OutboxSyncService {
  private running: Promise<SyncSummary> | null = null;
  private readonly handlers: readonly ItemSyncHandler[];

  constructor(
    private readonly repository: LocalLinkRepository,
    private readonly auth: AnonymousAuthClient,
    handlers?: readonly ItemSyncHandler[],
  ) {
    this.handlers = handlers ?? [new LinkItemSyncHandler(auth)];
  }

  syncPending(): Promise<SyncSummary> {
    this.running ??= this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  async refreshFirstPage(): Promise<void> {
    const accessToken = await this.auth.getAccessToken();
    const response = await fetch(`${API_URL}/v1/user-links?limit=20`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return;

    const payload = (await response.json()) as RemoteListResponse;
    for (const item of payload.items) {
      const record: RemoteLinkRecord = {
        userLinkId: item.id,
        contentId: item.contentId,
        originalUrl: item.originalUrl,
        normalizedUrl: item.content.normalizedUrl,
        domain: item.content.domain,
        title: item.content.title,
        status: item.status,
        savedAt: item.savedAt,
      };
      await this.repository.upsertRemote(record);
    }
  }

  private async run(): Promise<SyncSummary> {
    const items = await this.repository.listPending();
    const summary: SyncSummary = { attempted: 0, synced: 0, pending: 0, failed: 0 };

    for (const item of items) {
      summary.attempted += 1;
      await this.repository.markSyncing(item.localId);

      try {
        const handler = this.handlers.find((candidate) => candidate.supports(item.itemType));
        if (!handler) {
          await this.repository.markFailed(item.localId, `UNSUPPORTED_${item.itemType}`);
          summary.failed += 1;
          continue;
        }
        const result = await handler.sync(item);
        if (result.status === 'SYNCED') {
          await this.repository.markSynced(item.localId, result.response);
          summary.synced += 1;
        } else if (result.status === 'FAILED') {
          await this.repository.markFailed(item.localId, result.errorCode);
          summary.failed += 1;
        } else {
          await this.repository.markRetry(item.localId, result.errorCode);
          summary.pending += 1;
        }
      } catch {
        await this.repository.markRetry(item.localId, 'NETWORK_ERROR');
        summary.pending += 1;
      }
    }

    return summary;
  }
}
