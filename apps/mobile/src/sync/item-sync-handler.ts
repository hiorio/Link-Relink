import type { CreateUserLinkResponse, ItemType } from '@link-reminder/shared';
import type { PendingOutboxItem } from '../local/types';

export type OutboxEntry = PendingOutboxItem;

export type SyncResult =
  | { status: 'SYNCED'; response: CreateUserLinkResponse }
  | { status: 'PENDING'; errorCode: string }
  | { status: 'FAILED'; errorCode: string };

export interface ItemSyncHandler {
  supports(itemType: ItemType): boolean;
  sync(entry: OutboxEntry): Promise<SyncResult>;
}
