export const DATABASE_NAME = 'link-reminder.db';

export const DATABASE_SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS local_outbox (
  local_id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_request_id TEXT NOT NULL UNIQUE,
  url TEXT NOT NULL,
  item_type TEXT NOT NULL DEFAULT 'LINK' CHECK(item_type IN ('LINK', 'NOTE', 'IMAGE', 'FILE')),
  source TEXT NOT NULL,
  shared_at TEXT NOT NULL,
  sync_status TEXT NOT NULL CHECK(sync_status IN ('PENDING', 'SYNCING', 'SYNCED', 'FAILED')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_local_outbox_sync
  ON local_outbox(sync_status, created_at);

CREATE TABLE IF NOT EXISTS local_link_cache (
  cache_id TEXT PRIMARY KEY,
  local_id INTEGER UNIQUE,
  user_link_id TEXT UNIQUE,
  content_id TEXT,
  original_url TEXT NOT NULL,
  normalized_url TEXT,
  domain TEXT NOT NULL,
  title TEXT,
  image_url TEXT,
  summary_short TEXT,
  content_type TEXT,
  status TEXT NOT NULL DEFAULT 'UNREAD',
  saved_at TEXT NOT NULL,
  analysis_status TEXT,
  sync_status TEXT NOT NULL,
  cached_at TEXT NOT NULL,
  FOREIGN KEY(local_id) REFERENCES local_outbox(local_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_local_link_cache_saved
  ON local_link_cache(saved_at DESC);
`;

type LocalDatabase = {
  getAllAsync<T>(sql: string): Promise<T[]>;
  runAsync(sql: string): Promise<unknown>;
};

export async function migrateLocalSchema(database: LocalDatabase): Promise<void> {
  const columns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(local_outbox)');
  if (!columns.some((column) => column.name === 'item_type')) {
    await database.runAsync(
      "ALTER TABLE local_outbox ADD COLUMN item_type TEXT NOT NULL DEFAULT 'LINK'",
    );
  }
}
