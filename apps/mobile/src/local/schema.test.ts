import { describe, expect, it, vi } from 'vitest';
import { migrateLocalSchema } from './schema';

describe('migrateLocalSchema', () => {
  it('기존 Outbox에 item_type을 LINK 기본값으로 추가한다', async () => {
    const database = {
      getAllAsync: vi.fn().mockResolvedValue([{ name: 'local_id' }, { name: 'url' }]),
      runAsync: vi.fn().mockResolvedValue(undefined),
    };

    await migrateLocalSchema(database);

    expect(database.runAsync).toHaveBeenCalledWith(
      "ALTER TABLE local_outbox ADD COLUMN item_type TEXT NOT NULL DEFAULT 'LINK'",
    );
  });

  it('이미 확장된 Outbox는 다시 변경하지 않는다', async () => {
    const database = {
      getAllAsync: vi.fn().mockResolvedValue([{ name: 'local_id' }, { name: 'item_type' }]),
      runAsync: vi.fn(),
    };

    await migrateLocalSchema(database);

    expect(database.runAsync).not.toHaveBeenCalled();
  });
});
