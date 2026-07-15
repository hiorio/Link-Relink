import type { AnonymousAuthClient } from '../auth/anonymous-auth';
import type { ItemSyncHandler, OutboxEntry, SyncResult } from './item-sync-handler';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export class LinkItemSyncHandler implements ItemSyncHandler {
  constructor(private readonly auth: AnonymousAuthClient) {}

  supports(itemType: OutboxEntry['itemType']): boolean {
    return itemType === 'LINK';
  }

  async sync(entry: OutboxEntry): Promise<SyncResult> {
    try {
      let accessToken = await this.auth.getAccessToken();
      let response = await this.post(entry, accessToken);
      if (response.status === 401) {
        accessToken = await this.auth.refreshAccessToken();
        response = await this.post(entry, accessToken);
      }

      if (response.ok || response.status === 409) {
        return { status: 'SYNCED', response: await response.json() };
      }
      if (response.status >= 400 && response.status < 500) {
        return { status: 'FAILED', errorCode: `HTTP_${response.status}` };
      }
      return { status: 'PENDING', errorCode: `HTTP_${response.status}` };
    } catch {
      return { status: 'PENDING', errorCode: 'NETWORK_ERROR' };
    }
  }

  private post(entry: OutboxEntry, accessToken: string): Promise<Response> {
    return fetch(`${API_URL}/v1/user-links`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        url: entry.url,
        clientRequestId: entry.clientRequestId,
        source: entry.source,
        sharedAt: entry.sharedAt,
      }),
    });
  }
}
