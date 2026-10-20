/**
 * Equivalence of the onboarding defaults with Kotlin `PreloadDataLogic` (old unit through the real app runtime):
 * the preloaded rows (identical copies of each data set, same generated ids) and the suggestions.
 */
import * as Effect from 'effect/Effect';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, type TableDump } from '../../../../test/tableDump';
import { runLegacy } from '@ivy/core/legacy';
import { initAppRuntime } from '@ivy/di/AppRuntime';
import { PreloadDataLogic } from '@ivy/wallet/domain/deprecated/logic/PreloadDataLogic';
import { IvyAndroidApp } from '@ivy/wallet/IvyAndroidApp';
import { accountSuggestions, categorySuggestions, preloadAccounts, preloadCategories } from './preloadData';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

const old = <A>(f: (logic: PreloadDataLogic) => Effect.Effect<A>): Promise<A> => runLegacy(PreloadDataLogic.Tag.use(f));

async function runOn(set: DataSet, f: () => Promise<void>): Promise<TableDump> {
  await seed(set);
  resetUuids();
  await f();
  return dumpTables();
}

describe('onboarding defaults (PreloadDataLogic)', () => {
  beforeAll(async () => {
    await inMemoryIvyRoomDatabase();
    await initAppRuntime(IvyAndroidApp.appLayer());
  });
  afterAll(() => closeInMemoryDatabase());

  it.each(DATA_SETS)('preloadAccounts / preloadCategories — $name', async (set) => {
    expect(await runOn(set, preloadAccounts)).toEqual(await runOn(set, () => old((it) => it.preloadAccounts())));
    expect(await runOn(set, preloadCategories)).toEqual(await runOn(set, () => old((it) => it.preloadCategories())));
  });

  it('suggestions', async () => {
    for (const base of ['EUR', 'usd', '']) {
      expect(accountSuggestions(base)).toEqual(
        (await old((it) => Effect.succeed(it.accountSuggestions(base)))).map((it) => ({
          ...it,
          color: it.color.toArgb(),
        })),
      );
    }
    expect(categorySuggestions()).toEqual(
      (await old((it) => Effect.succeed(it.categorySuggestions()))).map((it) => ({ ...it, color: it.color.toArgb() })),
    );
  });
});
