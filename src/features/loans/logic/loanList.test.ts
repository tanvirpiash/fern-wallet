import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { PrefKey, prefs } from '@fern/core/storage/prefs';
import * as accounts from '@fern/features/accounts/data/accounts';
import type { Account } from '@fern/features/accounts/data/accounts';
import * as settings from '@fern/features/settings/data/settings';
import { Theme } from '@fern/features/settings/data/settings';
import * as loanRecords from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import * as loans from '../data/loans';
import { LoanType, type Loan } from '../data/loans';
import { saveRate } from '@fern/features/exchange-rates/data/exchangeRates';
import { amountPaidAndTotal, loadLoans, loanRemaining } from './loanList';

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

  it('sums without floating-point residue (0.7 + 0.2 + 0.1 pays off a 1.00 loan)', () => {
    const records = [record({ amount: 0.7 }), record({ amount: 0.2 }), record({ amount: 0.1 })];
    expect(amountPaidAndTotal(loan({ amount: 1 }), records)).toEqual([1, 1]);
    const increases = [0.1, 0.2].map((amount) => record({ amount, loanRecordType: LoanRecordType.INCREASE }));
    expect(amountPaidAndTotal(loan({ amount: 0 }), increases)).toEqual([0, 0.3]);
  });
});

describe('loanRemaining', () => {
  it('what is left never goes below 0: an overpaid loan shows 0 left and the overpaid amount', () => {
    expect(loanRemaining(100, 30)).toEqual({ left: 70, overpaid: 0 });
    expect(loanRemaining(100, 100)).toEqual({ left: 0, overpaid: 0 });
    // "Left to pay: −20.00" before
    expect(loanRemaining(100, 120)).toEqual({ left: 0, overpaid: 20 });
    expect(loanRemaining(0.3, 0.3)).toEqual({ left: 0, overpaid: 0 });
    expect(loanRemaining(1, 1.1)).toEqual({ left: 0, overpaid: 0.1 });
  });
});

describe('loadLoans', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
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
      // a record in the loan's own currency (records in another currency without a rate are left out, see below)
      record({ id: 'r1', loanId: 'borrow', amount: 250, accountId: 'a1' }),
      record({ id: 'r2', loanId: 'lend', amount: 20 }),
      record({ id: 'r3', loanId: 'paid', amount: 50 }),
    ]);

    // 1 EUR = 1.25 USD (without it the USD loan is left out of the EUR total: missing exchange rate)
    await saveRate({ baseCurrency: 'EUR', currency: 'USD', rate: 1.25, manualOverride: false });

    const data = await loadLoans();

    expect(data.pendingLoans.map((it) => it.loan.id)).toEqual(['borrow', 'lend']);
    expect(data.completedLoans.map((it) => it.loan.id)).toEqual(['paid']);
    const [borrow, lend] = data.pendingLoans;
    expect(borrow).toMatchObject({ amountPaid: 250, loanTotalAmount: 1000, percentPaid: 0.25, currencyCode: 'USD' });
    expect(lend).toMatchObject({ amountPaid: 20, loanTotalAmount: 200, percentPaid: 0.1, currencyCode: 'EUR' });
    // an account without a currency falls back to the base currency
    expect(data.completedLoans[0]?.currencyCode).toBe('EUR');
    expect(borrow?.formattedDisplayText).toMatch(/^250\.00 USD \/ 1,000\.00 USD \(25\.00%\)$/);
    // 750 USD left = 600 EUR
    expect(data.totalOweAmount).toBe('600.00 EUR');
    expect(data.totalOwedAmount).toBe('180.00 EUR');
  });

  it('a loan paid off in parts is completed (no 0.9999999999999999 paid of 1)', async () => {
    await loans.save(loan({ id: 'l1', amount: 1 }));
    await loanRecords.saveMany([0.7, 0.2, 0.1].map((amount, i) => record({ id: `r${i}`, amount })));
    const data = await loadLoans();
    expect(data.completedLoans.map((it) => it.loan.id)).toEqual(['l1']);
    expect(data.totalOweAmount).toBe('');
  });

  it('a loan whose rest shows as 0.00 is completed (converted records 50.004 + 49.995 of 100)', async () => {
    await loans.saveMany([loan({ id: 'l1', amount: 100 }), loan({ id: 'l2', amount: 100, orderNum: 1 })]);
    await loanRecords.saveMany([
      record({ id: 'r1', amount: 54, convertedAmount: 50.004 }),
      record({ id: 'r2', amount: 54, convertedAmount: 49.995 }),
      record({ id: 'r3', loanId: 'l2', amount: 99.99 }),
    ]);
    const data = await loadLoans();
    expect(data.completedLoans.map((it) => it.loan.id)).toEqual(['l1']);
    expect(data.pendingLoans.map((it) => it.loan.id)).toEqual(['l2']);
    expect(data.totalOweAmount).toBe('0.01 EUR');
  });

  it('the totals convert each loan to the base currency; an overpaid loan counts 0, not negative', async () => {
    await accounts.saveMany([account({ id: 'usd', currency: 'USD' }), account({ id: 'jpy', currency: 'JPY' })]);
    await saveRate({ baseCurrency: 'EUR', currency: 'USD', rate: 1.25, manualOverride: false });
    await saveRate({ baseCurrency: 'EUR', currency: 'JPY', rate: 160, manualOverride: false });
    await loans.saveMany([
      loan({ id: 'usd', amount: 1000, accountId: 'usd', orderNum: 0 }),
      loan({ id: 'jpy', amount: 16000, accountId: 'jpy', orderNum: 1 }),
      loan({ id: 'eur', amount: 100, type: LoanType.LEND, orderNum: 2 }),
      loan({ id: 'over', amount: 50, type: LoanType.LEND, orderNum: 3 }),
    ]);
    await loanRecords.saveMany([
      record({ id: 'r1', loanId: 'usd', amount: 500, accountId: 'usd' }),
      record({ id: 'r2', loanId: 'over', amount: 80 }),
    ]);
    const data = await loadLoans();
    // 500 USD = 400 EUR, 16,000 JPY = 100 EUR (not "16,500.00 EUR")
    expect(data.totalOweAmount).toBe('500.00 EUR');
    // the overpaid loan doesn't lower what the other one still owes you
    expect(data.totalOwedAmount).toBe('100.00 EUR');
    expect(data.missingCurrencies).toEqual([]);
  });

  it('missing exchange rate: a loan / record that cannot be converted is left out (never 1:1) and reported', async () => {
    await accounts.saveMany([account({ id: 'usd', currency: 'USD' }), account({ id: 'jpy', currency: 'JPY' })]);
    await saveRate({ baseCurrency: 'EUR', currency: 'USD', rate: 1.25, manualOverride: false });
    await loans.saveMany([
      loan({ id: 'usd', amount: 1000, accountId: 'usd', orderNum: 0 }),
      loan({ id: 'jpy', amount: 16000, accountId: 'jpy', orderNum: 1 }),
    ]);
    await loanRecords.saveMany([
      // 100 EUR paid on the USD loan (no stored conversion): converted now, 125 USD
      record({ id: 'r1', loanId: 'usd', amount: 100 }),
      // 1,000 JPY paid on the USD loan: no JPY rate → left out of the loan's numbers (was 1,000 USD)
      record({ id: 'r2', loanId: 'usd', amount: 1000, accountId: 'jpy' }),
    ]);
    const data = await loadLoans();
    const usd = data.pendingLoans.find((it) => it.loan.id === 'usd');
    expect(usd).toMatchObject({ amountPaid: 125, loanTotalAmount: 1000 });
    // 875 USD = 700 EUR; the JPY loan is left out of the total (was "16,700.00 EUR")
    expect(data.totalOweAmount).toBe('700.00 EUR');
    expect(data.missingCurrencies).toEqual(['JPY']);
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
