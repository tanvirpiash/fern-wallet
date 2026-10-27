/**
 * The shared all-time balances (`fetchAccountBalances`): cached between screens, and current — a transaction dated
 * later today counts once that time has come, also without a write or a resume in between.
 */
import { Instant } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { account, transaction } from '../../../../test/featureFixtures';
import { queryClient } from '@fern/core/query';
import { resetClock, setClock } from '@fern/core/time/clock';
import { saveMany as saveTransactions, TransactionType } from '@fern/features/transactions/data/transactions';
import * as accounts from '../data/accounts';
import { fetchAccountBalances } from './accountBalancesQuery';

const NINE = Instant.parse('2026-10-27T09:00:00Z');
const NOON = Instant.parse('2026-10-27T12:00:00Z');

describe('shared account balances', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    queryClient.clear();
    setClock({ now: NINE });
    await accounts.saveMany([account('a', 'USD', 0)]);
    await saveTransactions([
      transaction(TransactionType.INCOME, 'a', 100, null, { dateTime: Instant.parse('2026-10-01T10:00:00Z') }),
      // added in the morning for noon
      transaction(TransactionType.EXPENSE, 'a', 30, null, { dateTime: NOON }),
    ]);
  });

  afterAll(() => {
    resetClock();
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it('leave out a transaction dated later, then count it once its time has come', async () => {
    expect((await fetchAccountBalances()).get('a')?.toNumber()).toBe(100);
    // still before noon: the cached balances are reused
    setClock({ now: NINE.plusSeconds(3600) });
    const cached = await fetchAccountBalances();
    expect(cached.get('a')?.toNumber()).toBe(100);
    expect(await fetchAccountBalances()).toBe(cached);
    // past noon, nothing written in between
    setClock({ now: NOON.plusSeconds(60) });
    expect((await fetchAccountBalances()).get('a')?.toNumber()).toBe(70);
  });
});
