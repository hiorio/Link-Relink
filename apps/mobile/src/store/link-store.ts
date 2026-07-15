import NetInfo from '@react-native-community/netinfo';
import { create } from 'zustand';
import { AnonymousAuthClient } from '../auth/anonymous-auth';
import { DefaultLocalLinkSaveService } from '../local/save-service';
import { SQLiteLocalLinkRepository } from '../local/sqlite-repository';
import type { LocalLinkCard, LocalLinkSaveInput, LocalLinkSaveResult } from '../local/types';
import { OutboxSyncService } from '../sync/outbox-sync-service';

const repository = new SQLiteLocalLinkRepository();
const saveService = new DefaultLocalLinkSaveService({ repository });
const syncService = new OutboxSyncService(repository, new AnonymousAuthClient());

interface LinkState {
  cards: LocalLinkCard[];
  initialized: boolean;
  syncing: boolean;
  initialize: () => Promise<void>;
  save: (input: LocalLinkSaveInput) => Promise<LocalLinkSaveResult>;
  synchronize: () => Promise<void>;
}

let initialization: Promise<void> | null = null;
let networkSubscription: (() => void) | null = null;

export const useLinkStore = create<LinkState>((set, get) => ({
  cards: [],
  initialized: false,
  syncing: false,

  initialize: async () => {
    initialization ??= (async () => {
      await repository.initialize();
      await repository.recoverInterruptedSyncs();
      set({ cards: await repository.listRecent(), initialized: true });

      networkSubscription ??= NetInfo.addEventListener((state) => {
        if (state.isConnected) void get().synchronize();
      });
      void get().synchronize();
    })();
    await initialization;
  },

  save: async (input) => {
    await get().initialize();
    const result = await saveService.save(input);
    set((state) => ({ cards: [result.card, ...state.cards] }));
    void get().synchronize();
    return result;
  },

  synchronize: async () => {
    if (get().syncing) return;
    set({ syncing: true });
    try {
      await syncService.syncPending();
      try {
        await syncService.refreshFirstPage();
      } catch {
        // 캐시와 Outbox는 그대로 유지한다.
      }
      set({ cards: await repository.listRecent() });
    } finally {
      set({ syncing: false });
    }
  },
}));
