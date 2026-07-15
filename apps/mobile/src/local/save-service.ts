import { parseHttpUrl } from '@link-reminder/shared';
import * as Crypto from 'expo-crypto';
import type { LocalLinkRepository } from './repository';
import type { LocalLinkSaveInput, LocalLinkSaveResult } from './types';

export interface LocalLinkSaveService {
  save(input: LocalLinkSaveInput): Promise<LocalLinkSaveResult>;
}

export interface SaveServiceDependencies {
  repository: LocalLinkRepository;
  createId?: () => string;
  now?: () => Date;
  monotonicNow?: () => number;
}

export class DefaultLocalLinkSaveService implements LocalLinkSaveService {
  private readonly createId: () => string;
  private readonly now: () => Date;
  private readonly monotonicNow: () => number;

  constructor(private readonly dependencies: SaveServiceDependencies) {
    this.createId = dependencies.createId ?? (() => Crypto.randomUUID());
    this.now = dependencies.now ?? (() => new Date());
    this.monotonicNow = dependencies.monotonicNow ?? (() => performance.now());
  }

  async save(input: LocalLinkSaveInput): Promise<LocalLinkSaveResult> {
    const startedAt = this.monotonicNow();
    const url = extractHttpUrl(input.rawValue);
    if (!url) {
      throw new Error('HTTP 또는 HTTPS 링크를 입력해 주세요.');
    }

    const sharedAt = input.sharedAt ?? this.now().toISOString();
    const clientRequestId = this.createId();
    const persisted = await this.dependencies.repository.savePending({
      clientRequestId,
      itemType: 'LINK',
      url: url.toString(),
      source: input.source,
      sharedAt,
      domain: url.hostname.toLowerCase(),
    });
    const durationMs = Math.max(0, this.monotonicNow() - startedAt);

    // 민감한 쿼리가 있을 수 있으므로 URL은 로그에 남기지 않는다.
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.info('[local-save]', {
        source: input.source,
        durationMs: Math.round(durationMs),
        localId: persisted.localId,
      });
    }

    return {
      localId: persisted.localId,
      clientRequestId,
      card: persisted.card,
      savedAt: sharedAt,
      durationMs,
    };
  }
}

export function extractHttpUrl(rawValue: string): URL | null {
  const trimmed = rawValue.trim();
  const direct = parseHttpUrl(trimmed);
  if (direct) return direct;

  const candidate = trimmed.match(/https?:\/\/[^\s<>"']+/i)?.[0];
  if (!candidate) return null;

  // 공유 텍스트 끝의 일반적인 문장부호는 URL에서 제외한다.
  return parseHttpUrl(candidate.replace(/[),.;!?]+$/, ''));
}
