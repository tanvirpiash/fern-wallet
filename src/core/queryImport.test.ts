/** Writes refetch exactly the queries that read the written tables — once per import, not once per row. */
import { QueryObserver } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { importBackupJson } from '@fern/features/backup/logic/backup';
import { importMappedCsv } from '@fern/features/import/logic/csvImporter';
import { INITIAL_MAPPINGS } from '@fern/features/import/logic/columnMapping';
import { save as saveSettings, Theme } from '@fern/features/settings/data/settings';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../test/db/inMemoryDb';
import { connectQueryInvalidation, queryClient } from './query';

function watch(key: string, tables: string[]): { fetches: () => number; stop: () => void } {
  let fetches = 0;
  const observer = new QueryObserver(queryClient, {
    queryKey: [key],
    meta: { tables },
    queryFn: () => ++fetches,
  });
  const stop = observer.subscribe(() => undefined);
  return { fetches: () => fetches, stop };
}

const settle = () => new Promise((r) => setTimeout(r, 20));

describe('query invalidation by table', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    await saveSettings({
      theme: Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: '05000000-0000-0000-0000-000000000001',
    });
    connectQueryInvalidation();
  });
  afterEach(() => {
    queryClient.clear();
    closeInMemoryDatabase();
  });

  it('a CSV import refetches transaction / account queries once, exchange-rate queries never', async () => {
    const transactions = watch('trns', ['transactions']);
    const accounts = watch('accs', ['accounts']);
    const rates = watch('rates', ['exchange_rates']);
    await settle();
    const m = (field: keyof typeof INITIAL_MAPPINGS, index: number) => ({
      ...INITIAL_MAPPINGS[field],
      index,
      name: 'x',
    });
    await importMappedCsv(
      Array.from({ length: 51 }, (_, i) => ({
        values: i === 0 ? ['h'] : ['15/01/2023 10:00', `Account ${i % 3}`, 'Expense', String(i)],
      })),
      {
        ...INITIAL_MAPPINGS,
        date: m('date', 0),
        account: m('account', 1),
        type: m('type', 2),
        amount: m('amount', 3),
      } as never,
      () => undefined,
    );
    await settle();
    expect([transactions.fetches(), accounts.fetches(), rates.fetches()]).toEqual([2, 2, 1]);
    for (const it of [transactions, accounts, rates]) it.stop();
  });

  it('a backup import refetches what it wrote', async () => {
    const transactions = watch('trns', ['transactions']);
    const tags = watch('tags', ['tags']);
    await settle();
    await importBackupJson(
      JSON.stringify({
        accounts: [{ name: 'A', color: 0, id: '00000001-0000-0000-0000-000000000001' }],
        transactions: [
          {
            accountId: '00000001-0000-0000-0000-000000000001',
            type: 'INCOME',
            amount: 1,
            dateTime: 1,
            id: '00000002-0000-0000-0000-000000000001',
          },
        ],
      }),
    );
    await settle();
    expect(transactions.fetches()).toBe(2);
    expect(tags.fetches()).toBe(1); // no tags in the backup: nothing written, no refetch
    transactions.stop();
    tags.stop();
  });
});
