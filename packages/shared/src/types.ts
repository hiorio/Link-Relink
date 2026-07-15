export const syncStatuses = ['PENDING', 'SYNCING', 'SYNCED', 'FAILED'] as const;
export type SyncStatus = (typeof syncStatuses)[number];

export const itemTypes = ['LINK', 'NOTE', 'IMAGE', 'FILE'] as const;
export type ItemType = (typeof itemTypes)[number];

export const userLinkStatuses = [
  'UNREAD',
  'LATER',
  'IN_PROGRESS',
  'COMPLETED',
  'ARCHIVED',
  'DELETED',
] as const;
export type UserLinkStatus = (typeof userLinkStatuses)[number];

export type SaveSource = 'in_app' | 'share_extension' | 'system_action';

export interface CreateUserLinkRequest {
  url: string;
  clientRequestId: string;
  source: SaveSource;
  sharedAt: string;
}

export interface CreateUserLinkResponse {
  userLinkId: string;
  itemId: string;
  contentId: string;
  duplicate: boolean;
  analysisStatus: 'QUEUED';
}

export interface AnonymousAuthResponse {
  userId: string;
  deviceId: string;
  accessToken: string;
  refreshToken: string;
}
