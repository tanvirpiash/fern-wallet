import * as Effect from 'effect/Effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { execute, queryScalar } from '@ivy/core/db/database';
import type { IvyRoomDatabase } from '@ivy/data/db/IvyRoomDatabase';
import * as settings from './settings';
import { Theme, type Settings } from './settings';
import { deleteAllUsers } from './users';

const row = (overrides: Partial<Settings> = {}): Settings => ({
  theme: Theme.AUTO,
  currency: 'EUR',
  bufferAmount: 100,
  name: '',
  isSynced: false,
  isDeleted: false,
  id: 's1',
  ...overrides,
});

describe('settings data', () => {
  let db: IvyRoomDatabase;
  beforeEach(async () => {
    db = await inMemoryIvyRoomDatabase();
  });
  afterEach(() => closeInMemoryDatabase());

  it('round-trips the settings row', async () => {
    const s = row({ theme: Theme.AMOLED_DARK, name: 'Me', isSynced: true });
    await settings.save(s);
    expect(await settings.findFirst()).toEqual(s);
    expect(await settings.findFirstOrNull()).toEqual(s);
    expect(await settings.findById('s1')).toEqual(s);
    expect(await settings.findAll()).toEqual([s]);
  });

  it('findFirst throws without a row; findFirstOrNull is null', async () => {
    await expect(settings.findFirst()).rejects.toThrow('The query result was empty');
    expect(await settings.findFirstOrNull()).toBeNull();
    expect(await settings.findById('s1')).toBeNull();
  });

  it('getBaseCurrency reads the row currency, else falls back', async () => {
    expect(await settings.getBaseCurrency()).toMatch(/^[A-Z]{3}$/);
    await settings.save(row({ currency: 'BGN' }));
    expect(await settings.getBaseCurrency()).toBe('BGN');
  });

  it('upserts and deletes', async () => {
    await settings.saveMany([row({ id: 'a' }), row({ id: 'b' })]);
    await settings.save(row({ id: 'a', bufferAmount: 5 }));
    expect((await settings.findById('a'))?.bufferAmount).toBe(5);
    await settings.deleteById('a');
    expect((await settings.findAll()).map((it) => it.id)).toEqual(['b']);
    await settings.deleteAll();
    expect(await settings.findAll()).toEqual([]);
  });

  it('reads the same as the old SettingsDao', async () => {
    await settings.save(row({ theme: Theme.DARK }));
    expect(await Effect.runPromise(db.settingsDao.findFirst())).toEqual(await settings.findFirst());
  });

  it('deleteAllUsers clears the legacy users table', async () => {
    await execute(
      "INSERT INTO users (email, authProviderType, firstName, color, testUser, id) VALUES ('a@b.c', 'GOOGLE', 'A', 0, 0, 'u1')",
    );
    expect(await queryScalar('SELECT COUNT(*) FROM users')).toBe(1);
    await deleteAllUsers();
    expect(await queryScalar('SELECT COUNT(*) FROM users')).toBe(0);
  });
});
