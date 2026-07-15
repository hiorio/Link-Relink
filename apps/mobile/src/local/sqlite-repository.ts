import type { CreateUserLinkResponse } from '@link-reminder/shared';
import * as SQLite from 'expo-sqlite';
import type {
  LocalLinkRepository,
  PendingLinkRecord,
  RemoteLinkRecord,
} from './repository';
import { DATABASE_NAME, DATABASE_SCHEMA, migrateLocalSchema } from './schema';
import type { LocalLinkCard, PendingOutboxItem } from './types';

type CardRow = {
  cache_id: string;
  local_id: number | null;
  user_link_id: string | null;
  content_id: string | null;
  original_url: string;
  normalized_url: string | null;
  domain: string;
  title: string | null;
  status: LocalLinkCard['status'];
  saved_at: string;
  sync_status: LocalLinkCard['syncStatus'];
};

type OutboxRow = {
  local_id: number;
  client_request_id: string;
  item_type: PendingOutboxItem['itemType'];
  url: string;
  source: PendingOutboxItem['source'];
  shared_at: string;
  retry_count: number;
};

export class SQLiteLocalLinkRepository implements LocalLinkRepository {
  private databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

  async initialize(): Promise<void> {
    const database = await this.database();
    await database.execAsync(DATABASE_SCHEMA);
    await migrateLocalSchema(database);
  }

  async recoverInterruptedSyncs(): Promise<void> {
    const database = await this.database();
    await database.runAsync(
      `UPDATE local_outbox
       SET sync_status = 'PENDING', updated_at = ?
       WHERE sync_status = 'SYNCING'`,
      new Date().toISOString(),
    );
    await database.runAsync(
      `UPDATE local_link_cache SET sync_status = 'PENDING'
       WHERE local_id IN (SELECT local_id FROM local_outbox WHERE sync_status = 'PENDING')`,
    );
  }

  async savePending(record: PendingLinkRecord): Promise<{ localId: number; card: LocalLinkCard }> {
    const database = await this.database();
    const now = new Date().toISOString();
    let localId = 0;

    await database.withExclusiveTransactionAsync(async (transaction) => {
      const result = await transaction.runAsync(
        `INSERT INTO local_outbox
          (client_request_id, url, item_type, source, shared_at, sync_status, retry_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'PENDING', 0, ?, ?)`,
        record.clientRequestId,
        record.url,
        record.itemType,
        record.source,
        record.sharedAt,
        now,
        now,
      );
      localId = result.lastInsertRowId;

      await transaction.runAsync(
        `INSERT INTO local_link_cache
          (cache_id, local_id, original_url, domain, status, saved_at, sync_status, cached_at)
         VALUES (?, ?, ?, ?, 'UNREAD', ?, 'PENDING', ?)`,
        `local:${localId}`,
        localId,
        record.url,
        record.domain,
        record.sharedAt,
        now,
      );
    });

    return {
      localId,
      card: {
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
      },
    };
  }

  async listRecent(limit = 20): Promise<LocalLinkCard[]> {
    const database = await this.database();
    const rows = await database.getAllAsync<CardRow>(
      `SELECT cache_id, local_id, user_link_id, content_id, original_url,
              normalized_url, domain, title, status, saved_at, sync_status
       FROM local_link_cache
       WHERE status != 'DELETED'
       ORDER BY saved_at DESC
       LIMIT ?`,
      limit,
    );
    return rows.map(mapCard);
  }

  async listPending(limit = 20): Promise<PendingOutboxItem[]> {
    const database = await this.database();
    const rows = await database.getAllAsync<OutboxRow>(
      `SELECT local_id, client_request_id, item_type, url, source, shared_at, retry_count
       FROM local_outbox
       WHERE sync_status = 'PENDING'
       ORDER BY created_at ASC
       LIMIT ?`,
      limit,
    );
    return rows.map((row) => ({
      localId: row.local_id,
      clientRequestId: row.client_request_id,
      itemType: row.item_type,
      url: row.url,
      source: row.source,
      sharedAt: row.shared_at,
      retryCount: row.retry_count,
    }));
  }

  async markSyncing(localId: number): Promise<void> {
    await this.setOutboxState(localId, 'SYNCING', null, false);
  }

  async markSynced(localId: number, response: CreateUserLinkResponse): Promise<void> {
    const database = await this.database();
    const now = new Date().toISOString();
    await database.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.runAsync(
        `UPDATE local_outbox
         SET sync_status = 'SYNCED', last_error = NULL, updated_at = ?
         WHERE local_id = ?`,
        now,
        localId,
      );
      await transaction.runAsync(
        `UPDATE local_link_cache
         SET cache_id = ?, user_link_id = ?, content_id = ?, sync_status = 'SYNCED',
             analysis_status = ?, cached_at = ?
         WHERE local_id = ?`,
        `server:${response.userLinkId}`,
        response.userLinkId,
        response.contentId,
        response.analysisStatus,
        now,
        localId,
      );
    });
  }

  async markRetry(localId: number, errorCode: string): Promise<void> {
    await this.setOutboxState(localId, 'PENDING', errorCode, true);
  }

  async markFailed(localId: number, errorCode: string): Promise<void> {
    await this.setOutboxState(localId, 'FAILED', errorCode, true);
  }

  async upsertRemote(record: RemoteLinkRecord): Promise<void> {
    const database = await this.database();
    const now = new Date().toISOString();
    await database.runAsync(
      `INSERT INTO local_link_cache
        (cache_id, user_link_id, content_id, original_url, normalized_url, domain, title,
         status, saved_at, sync_status, cached_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'SYNCED', ?)
       ON CONFLICT(user_link_id) DO UPDATE SET
         content_id = excluded.content_id,
         original_url = excluded.original_url,
         normalized_url = excluded.normalized_url,
         domain = excluded.domain,
         title = excluded.title,
         status = excluded.status,
         saved_at = excluded.saved_at,
         sync_status = 'SYNCED',
         cached_at = excluded.cached_at`,
      `server:${record.userLinkId}`,
      record.userLinkId,
      record.contentId,
      record.originalUrl,
      record.normalizedUrl,
      record.domain,
      record.title,
      record.status,
      record.savedAt,
      now,
    );
  }

  private async database(): Promise<SQLite.SQLiteDatabase> {
    this.databasePromise ??= SQLite.openDatabaseAsync(DATABASE_NAME);
    return this.databasePromise;
  }

  private async setOutboxState(
    localId: number,
    status: LocalLinkCard['syncStatus'],
    errorCode: string | null,
    incrementRetry: boolean,
  ): Promise<void> {
    const database = await this.database();
    const now = new Date().toISOString();
    await database.withExclusiveTransactionAsync(async (transaction) => {
      await transaction.runAsync(
        `UPDATE local_outbox
         SET sync_status = ?, last_error = ?,
             retry_count = retry_count + ?, updated_at = ?
         WHERE local_id = ?`,
        status,
        errorCode,
        incrementRetry ? 1 : 0,
        now,
        localId,
      );
      await transaction.runAsync(
        `UPDATE local_link_cache SET sync_status = ?, cached_at = ? WHERE local_id = ?`,
        status,
        now,
        localId,
      );
    });
  }
}

function mapCard(row: CardRow): LocalLinkCard {
  return {
    cacheId: row.cache_id,
    localId: row.local_id,
    userLinkId: row.user_link_id,
    contentId: row.content_id,
    originalUrl: row.original_url,
    normalizedUrl: row.normalized_url,
    domain: row.domain,
    title: row.title,
    status: row.status,
    savedAt: row.saved_at,
    syncStatus: row.sync_status,
  };
}
