/**
 * Characterization of the onboarding defaults (Kotlin `PreloadDataLogic`): the preloaded rows (sequential ids) and
 * the suggestions.
 *
 * Equivalence evidence: in commit 3be4b8c ("D3 (1/2)") this file ran the old `PreloadDataLogic` (real app runtime)
 * and the new functions on identical copies of the 4 repository data sets and compared every table row and the
 * suggestions (colors as `toArgb()`) exactly — all equal; the snapshots were recorded from the new functions right
 * after.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { DATA_SETS, seed, type DataSet } from '../../../../test/repositoryDataSets';
import { resetUuids } from '../../../../test/sequentialUuid';
import { dumpTables, tableChanges } from '../../../../test/tableDump';
import { accountSuggestions, categorySuggestions, preloadAccounts, preloadCategories } from './preloadData';

vi.mock('expo-crypto', () => import('../../../../test/sequentialUuid'));

async function changes(set: DataSet, f: () => Promise<void>) {
  await seed(set);
  const before = await dumpTables();
  resetUuids();
  await f();
  return tableChanges(before, await dumpTables());
}

describe('onboarding defaults (Kotlin PreloadDataLogic)', () => {
  beforeAll(() => inMemoryIvyRoomDatabase());
  afterAll(() => closeInMemoryDatabase());

  it.each(DATA_SETS)('preloadAccounts / preloadCategories — $name', async (set) => {
    expect({
      accounts: await changes(set, preloadAccounts),
      categories: await changes(set, preloadCategories),
    }).toMatchSnapshot();
  });

  it('suggestions', () => {
    expect({
      accounts: ['EUR', 'usd', ''].map((base) => accountSuggestions(base)),
      categories: categorySuggestions(),
    }).toMatchSnapshot();
  });
});
