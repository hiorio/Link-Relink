import { DatabaseSync } from 'node:sqlite';
import { performance } from 'node:perf_hooks';

const sampleCount = Number(process.env.BENCH_REQUESTS ?? 5000);
const warmupCount = 500;

function run(includeItemType) {
  const database = new DatabaseSync(':memory:');
  database.exec(`
    PRAGMA journal_mode = MEMORY;
    PRAGMA synchronous = OFF;
    CREATE TABLE local_outbox (
      local_id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_request_id TEXT NOT NULL UNIQUE,
      url TEXT NOT NULL,
      ${includeItemType ? "item_type TEXT NOT NULL DEFAULT 'LINK'," : ''}
      source TEXT NOT NULL,
      shared_at TEXT NOT NULL,
      sync_status TEXT NOT NULL,
      retry_count INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE local_link_cache (
      cache_id TEXT PRIMARY KEY,
      local_id INTEGER UNIQUE,
      original_url TEXT NOT NULL,
      domain TEXT NOT NULL,
      status TEXT NOT NULL,
      saved_at TEXT NOT NULL,
      sync_status TEXT NOT NULL,
      cached_at TEXT NOT NULL
    );
  `);

  const outbox = database.prepare(
    includeItemType
      ? `INSERT INTO local_outbox
          (client_request_id, url, item_type, source, shared_at, sync_status, retry_count, created_at, updated_at)
         VALUES (?, ?, 'LINK', 'in_app', ?, 'PENDING', 0, ?, ?)`
      : `INSERT INTO local_outbox
          (client_request_id, url, source, shared_at, sync_status, retry_count, created_at, updated_at)
         VALUES (?, ?, 'in_app', ?, 'PENDING', 0, ?, ?)`,
  );
  const cache = database.prepare(
    `INSERT INTO local_link_cache
      (cache_id, local_id, original_url, domain, status, saved_at, sync_status, cached_at)
     VALUES (?, ?, ?, 'example.com', 'UNREAD', ?, 'PENDING', ?)`,
  );

  const samples = [];
  for (let index = 0; index < sampleCount + warmupCount; index += 1) {
    const now = '2026-07-15T03:00:00.000Z';
    const url = `https://example.com/${index}`;
    const startedAt = performance.now();
    database.exec('BEGIN IMMEDIATE');
    const result = outbox.run(`request-${index}`, url, now, now, now);
    cache.run(`local:${result.lastInsertRowid}`, result.lastInsertRowid, url, now, now);
    database.exec('COMMIT');
    if (index >= warmupCount) samples.push(performance.now() - startedAt);
  }
  database.close();
  samples.sort((left, right) => left - right);
  return {
    averageMs: samples.reduce((sum, value) => sum + value, 0) / samples.length,
    p95Ms: samples[Math.ceil(samples.length * 0.95) - 1],
  };
}

const before = run(false);
const after = run(true);
console.log(
  JSON.stringify(
    {
      environment: 'Node.js node:sqlite in-memory; not a device benchmark',
      samples: sampleCount,
      before: { averageMs: Number(before.averageMs.toFixed(4)), p95Ms: Number(before.p95Ms.toFixed(4)) },
      after: { averageMs: Number(after.averageMs.toFixed(4)), p95Ms: Number(after.p95Ms.toFixed(4)) },
      p95DeltaMs: Number((after.p95Ms - before.p95Ms).toFixed(4)),
    },
    null,
    2,
  ),
);
