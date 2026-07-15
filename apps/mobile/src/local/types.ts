import type { ItemType, SaveSource, SyncStatus, UserLinkStatus } from '@link-reminder/shared';

export interface LocalLinkSaveInput {
  rawValue: string;
  source: SaveSource;
  sharedAt?: string;
}

export interface LocalLinkCard {
  cacheId: string;
  localId: number | null;
  userLinkId: string | null;
  contentId: string | null;
  originalUrl: string;
  normalizedUrl: string | null;
  domain: string;
  title: string | null;
  status: UserLinkStatus;
  savedAt: string;
  syncStatus: SyncStatus;
}

export interface LocalLinkSaveResult {
  localId: number;
  clientRequestId: string;
  card: LocalLinkCard;
  savedAt: string;
  durationMs: number;
}

export interface PendingOutboxItem {
  localId: number;
  clientRequestId: string;
  itemType: ItemType;
  url: string;
  source: SaveSource;
  sharedAt: string;
  retryCount: number;
}

export interface SyncSummary {
  attempted: number;
  synced: number;
  pending: number;
  failed: number;
}
