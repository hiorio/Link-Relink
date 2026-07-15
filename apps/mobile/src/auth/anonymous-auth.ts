import type { AnonymousAuthResponse } from '@link-reminder/shared';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
const KEYS = {
  deviceId: 'identity.deviceId',
  userId: 'identity.userId',
  accessToken: 'identity.accessToken',
  refreshToken: 'identity.refreshToken',
} as const;

export class AnonymousAuthClient {
  async getAccessToken(): Promise<string> {
    const existing = await SecureStore.getItemAsync(KEYS.accessToken);
    if (existing) return existing;
    return (await this.issue()).accessToken;
  }

  async refreshAccessToken(): Promise<string> {
    const refreshToken = await SecureStore.getItemAsync(KEYS.refreshToken);
    if (!refreshToken) return (await this.issue()).accessToken;

    const response = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) {
      await SecureStore.deleteItemAsync(KEYS.accessToken);
      await SecureStore.deleteItemAsync(KEYS.refreshToken);
      return (await this.issue()).accessToken;
    }
    const identity = (await response.json()) as AnonymousAuthResponse;
    await this.persist(identity);
    return identity.accessToken;
  }

  private async issue(): Promise<AnonymousAuthResponse> {
    const deviceId =
      (await SecureStore.getItemAsync(KEYS.deviceId)) ?? Crypto.randomUUID();
    await SecureStore.setItemAsync(KEYS.deviceId, deviceId);

    const response = await fetch(`${API_URL}/v1/auth/anonymous`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        deviceId,
        platform: Platform.OS,
        appVersion: '0.1.0',
      }),
    });
    if (!response.ok) {
      throw new Error(`ANONYMOUS_AUTH_${response.status}`);
    }
    const identity = (await response.json()) as AnonymousAuthResponse;
    await this.persist(identity);
    return identity;
  }

  private async persist(identity: AnonymousAuthResponse): Promise<void> {
    await Promise.all([
      SecureStore.setItemAsync(KEYS.deviceId, identity.deviceId),
      SecureStore.setItemAsync(KEYS.userId, identity.userId),
      SecureStore.setItemAsync(KEYS.accessToken, identity.accessToken),
      SecureStore.setItemAsync(KEYS.refreshToken, identity.refreshToken),
    ]);
  }
}
