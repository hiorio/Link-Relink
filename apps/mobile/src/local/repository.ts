import type { CreateUserLinkResponse, UserLinkStatus } from '@link-reminder/shared';
import type { ItemType } from '@link-reminder/shared';
import type { LocalLinkCard, PendingOutboxItem } from './types';

export interface PendingLinkRecord {
  clientRequestId: string;
  itemType: ItemType;
  url: string;
  source: PendingOutboxItem['source'];
  sharedAt: string;
  domain: string;
}

export interface RemoteLinkRecord {
  userLinkId: string;
  contentId: string;
  originalUrl: string;
  normalizedUrl: string;
  domain: string;
  title: string | null;
  status: UserLinkStatus;
  savedAt: string;
}

export interface LocalLinkRepository {
  initialize(): Promise<void>;
  recoverInterruptedSyncs(): Promise<void>;
  savePending(record: PendingLinkRecord): Promise<{ localId: number; card: LocalLinkCard }>;
  listRecent(limit?: number): Promise<LocalLinkCard[]>;
  listPending(limit?: number): Promise<PendingOutboxItem[]>;
  markSyncing(localId: number): Promise<void>;
  markSynced(localId: number, response: CreateUserLinkResponse): Promise<void>;
  markRetry(localId: number, errorCode: string): Promise<void>;
  markFailed(localId: number, errorCode: string): Promise<void>;
  upsertRemote(record: RemoteLinkRecord): Promise<void>;
}
