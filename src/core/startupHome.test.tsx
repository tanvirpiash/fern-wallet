/**
 * The app start reads the theme once and starts loading Home's data while Main mounts: the screen's query finds it
 * (a later start / mount reads nothing again).
 */
import { act, create } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../test/db/inMemoryDb';
import { account, seed, settings } from '../../test/repositoryDataSets';
import { initHomePeriod } from '@fern/features/home/logic/homeActions';
import { homeQuery } from '@fern/features/home/hooks/useHomeScreen';
import * as database from './db/database';
import { queryClient } from './query';
import { PrefKey, prefs } from './storage/prefs';
import { startApp, useAppTheme } from './startup';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('app start: Home and theme', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    queryClient.clear();
    prefs.clear();
    prefs.setBoolean(PrefKey.onboardingCompleted, true);
    await seed({
      name: 'home',
      settings: [settings('USD')],
      accounts: [account('usd')],
      categories: [],
      tags: [],
      associations: [],
      transactions: [],
      rates: [],
    });
  });
  afterEach(() => {
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it("prefetches Home's query (same key as the screen) and reads the theme once", async () => {
    const themeReads = vi.spyOn(database, 'queryScalar');
    await startApp();
    const { period, startDayOfMonth } = initHomePeriod();
    await vi.waitFor(() =>
      expect(queryClient.getQueryState(homeQuery(period, startDayOfMonth).queryKey)?.status).toBe('success'),
    );
    function Probe(): null {
      useAppTheme();
      return null;
    }
    await act(async () => {
      create(<Probe />);
    });
    expect(themeReads.mock.calls.filter(([sql]) => String(sql).includes('SELECT theme'))).toHaveLength(1);
  });
});
