import { Prisma } from '@prisma/client';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Item model contract', () => {
  it('Reminder는 UserLink가 아니라 Item을 참조한다', () => {
    const reminder = Prisma.dmmf.datamodel.models.find((model) => model.name === 'Reminder');
    const itemRelation = reminder?.fields.find((field) => field.name === 'item');

    expect(reminder?.fields.some((field) => field.name === 'itemId')).toBe(true);
    expect(reminder?.fields.some((field) => field.name === 'userLinkId')).toBe(false);
    expect(itemRelation?.relationFromFields).toEqual(['itemId']);
  });

  it('ItemType 확장 enum을 유지한다', () => {
    const itemType = Prisma.dmmf.datamodel.enums.find((entry) => entry.name === 'ItemType');
    expect(itemType?.values.map((entry) => entry.name)).toEqual(['LINK', 'NOTE', 'IMAGE', 'FILE']);
  });

  it('migration이 기존 UserLink ID와 상태 날짜를 Item으로 백필한다', () => {
    const migration = readFileSync(
      resolve(process.cwd(), 'prisma/migrations/20260715020000_add_items/migration.sql'),
      'utf8',
    );

    expect(migration).toContain('INSERT INTO "items"');
    expect(migration).toContain('FROM "user_links"');
    expect(migration).toContain('"status"::text::"ItemStatus"');
    expect(migration).toContain('FOREIGN KEY ("id") REFERENCES "items"("id")');
    expect(migration).not.toContain('TRUNCATE');
  });
});
