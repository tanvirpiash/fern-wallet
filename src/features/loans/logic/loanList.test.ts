import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../../test/room/InMemoryRoom';
import { PrefKey, prefs } from '@ivy/core/storage/prefs';
import * as accounts from '@ivy/features/accounts/data/accounts';
import type { Account } from '@ivy/features/accounts/data/accounts';
import * as settings from '@ivy/features/settings/data/settings';
import { Theme } from '@ivy/features/settings/data/settings';
import * as loanRecords from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import * as loans from '../data/loans';
import { LoanType, type Loan } from '../data/loans';
import { amountPaidAndTotal, loadLoans } from './loanList';

const loan = (overrides: Partial<Loan> = {}): Loan => ({
  name: 'Car',
  amount: 1000,
  type: LoanType.BORROW,
  color: 0,
  icon: null,
  orderNum: 0,
  accountId: null,
  note: null,
  isSynced: false,
  isDeleted: false,
  dateTime: null,
  id: 'l1',
  ...overrides,
});

const record = (overrides: Partial<LoanRecord> = {}): LoanRecord => ({
  loanId: 'l1',
  amount: 100,
  note: null,
  dateTime: Instant.ofEpochMilli(1_700_000_000_000),
  interest: false,
  accountId: null,
  convertedAmount: null,
  loanRecordType: LoanRecordType.DECREASE,
  isSynced: false,
  isDeleted: false,
  id: 'r1',
  ...overrides,
});

const account = (overrides: Partial<Account> = {}): Account => ({
  name: 'Cash',
  currency: 'USD',
  color: 0,
  icon: null,
  orderNum: 0,
  includeInBalance: true,
  isSynced: false,
  isDeleted: false,
  id: 'a1',
  ...overrides,
});

describe('amountPaidAndTotal', () => {
  it('decreases pay off, increases raise the total, interest is ignored, converted amounts win', () => {
    const records = [
      record({ amount: 100 }),
      record({ amount: 50, convertedAmount: 40 }),
      record({ amount: 300, loanRecordType: LoanRecordType.INCREASE }),
      record({ amount: 70, interest: true }),
    ];
    expect(amountPaidAndTotal(loan({ amount: 1000 }), records)).toEqual([140, 1300]);
  });

  it('is [0, amount] without records', () => {
    expect(amountPaidAndTotal(loan({ amount: 250 }), [])).toEqual([0, 250]);
  });
});

describe('loadLoans', () => {
  beforeEach(async () => {
    await inMemoryIvyRoomDatabase();
    prefs.clear();
    await settings.save({
      theme: Theme.AUTO,
      currency: 'EUR',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: 's1',
    });
  });
  afterEach(() => closeInMemoryDatabase());

  it('splits pending and completed loans and sums what you owe / are owed in the base currency', async () => {
    await accounts.saveMany([
      account({ id: 'a1', currency: 'USD' }),
      account({ id: 'a2', currency: null, orderNum: 1 }),
    ]);
    await loans.saveMany([
      loan({ id: 'borrow', amount: 1000, type: LoanType.BORROW, accountId: 'a1', orderNum: 0 }),
      loan({ id: 'lend', amount: 200, type: LoanType.LEND, orderNum: 1 }),
      loan({ id: 'paid', amount: 50, type: LoanType.LEND, accountId: 'a2', orderNum: 2 }),
    ]);
    await loanRecords.saveMany([
      record({ id: 'r1', loanId: 'borrow', amount: 250 }),
      record({ id: 'r2', loanId: 'lend', amount: 20 }),
      record({ id: 'r3', loanId: 'paid', amount: 50 }),
    ]);

    const data = await loadLoans();

    expect(data.pendingLoans.map((it) => it.loan.id)).toEqual(['borrow', 'lend']);
    expect(data.completedLoans.map((it) => it.loan.id)).toEqual(['paid']);
    const [borrow, lend] = data.pendingLoans;
    expect(borrow).toMatchObject({ amountPaid: 250, loanTotalAmount: 1000, percentPaid: 0.25, currencyCode: 'USD' });
    expect(lend).toMatchObject({ amountPaid: 20, loanTotalAmount: 200, percentPaid: 0.1, currencyCode: 'EUR' });
    // an account without a currency falls back to the base currency
    expect(data.completedLoans[0]?.currencyCode).toBe('EUR');
    expect(borrow?.formattedDisplayText).toMatch(/^250\.00 USD \/ 1,000\.00 USD \(25\.00%\)$/);
    expect(data.totalOweAmount).toBe('750.00 EUR');
    expect(data.totalOwedAmount).toBe('180.00 EUR');
  });

  it('preselects the last selected account, else the first; a new loan starts in its currency', async () => {
    await accounts.saveMany([
      account({ id: 'a1', currency: 'USD' }),
      account({ id: 'a2', currency: 'BGN', orderNum: 1 }),
    ]);
    expect((await loadLoans()).selectedAccount?.id).toBe('a1');
    expect((await loadLoans()).baseCurrency).toBe('USD');

    prefs.setString(PrefKey.lastSelectedAccountId, 'a2');
    const data = await loadLoans();
    expect(data.selectedAccount?.id).toBe('a2');
    expect(data.baseCurrency).toBe('BGN');

    prefs.setString(PrefKey.lastSelectedAccountId, 'gone');
    expect((await loadLoans()).selectedAccount).toBeNull();
    expect((await loadLoans()).baseCurrency).toBe('EUR');
  });

  it('shows no totals when nothing is owed; a 0 total counts as pending', async () => {
    await loans.save(loan({ id: 'zero', amount: 0 }));
    const data = await loadLoans();
    expect(data.totalOweAmount).toBe('');
    expect(data.totalOwedAmount).toBe('');
    expect(data.pendingLoans[0]?.percentPaid).toBe(0);
  });
});
