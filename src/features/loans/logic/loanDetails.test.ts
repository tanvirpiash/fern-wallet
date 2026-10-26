import { Instant } from '@js-joda/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import * as accounts from '@fern/features/accounts/data/accounts';
import type { Account } from '@fern/features/accounts/data/accounts';
import * as settings from '@fern/features/settings/data/settings';
import { Theme } from '@fern/features/settings/data/settings';
import * as transactions from '@fern/features/transactions/data/transactions';
import { TransactionType, type Transaction } from '@fern/features/transactions/data/transactions';
import * as loanRecords from '../data/loanRecords';
import { LoanRecordType, type LoanRecord } from '../data/loanRecords';
import * as loans from '../data/loans';
import { LoanType, type Loan } from '../data/loans';
import { saveRate } from '@fern/features/exchange-rates/data/exchangeRates';
import { loadLoanDetails, loanAmounts } from './loanDetails';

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

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  accountId: 'a1',
  type: TransactionType.INCOME,
  amount: 10,
  toAccountId: null,
  toAmount: null,
  title: null,
  description: null,
  dateTime: Instant.ofEpochMilli(1_700_000_000_000),
  categoryId: null,
  dueDate: null,
  recurringRuleId: null,
  paidForDateTime: null,
  attachmentUrl: null,
  loanId: 'l1',
  loanRecordId: null,
  isSynced: false,
  isDeleted: false,
  id: 't1',
  ...overrides,
});

describe('loanAmounts', () => {
  it('paid = decreases, interest = interest decreases, total = amount + increases (converted amounts win)', () => {
    const records = [
      record({ amount: 100 }),
      record({ amount: 50, convertedAmount: 45 }),
      record({ amount: 30, interest: true }),
      record({ amount: 500, loanRecordType: LoanRecordType.INCREASE, convertedAmount: 400 }),
      // an increase never counts as interest
      record({ amount: 7, loanRecordType: LoanRecordType.INCREASE, interest: true }),
    ];
    expect(loanAmounts(1000, records)).toEqual({ amountPaid: 145, loanInterestAmountPaid: 30, loanTotalAmount: 1407 });
  });

  it('sums without floating-point residue', () => {
    const records = [0.7, 0.2, 0.1].flatMap((amount) => [
      record({ amount }),
      record({ amount, interest: true }),
      record({ amount, loanRecordType: LoanRecordType.INCREASE }),
    ]);
    expect(loanAmounts(0.1, records)).toEqual({ amountPaid: 1, loanInterestAmountPaid: 1, loanTotalAmount: 1.1 });
  });
});

describe('loadLoanDetails', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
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

  it('loads the loan in its account currency with its records, amounts and transactions', async () => {
    await accounts.saveMany([account({ id: 'a1', currency: 'USD' }), account({ id: 'a2', currency: null })]);
    await loans.save(loan({ accountId: 'a1' }));
    await loanRecords.saveMany([
      record({ id: 'r1', accountId: 'a2', amount: 100, dateTime: Instant.ofEpochMilli(2_000) }),
      record({ id: 'r2', amount: 20, interest: true, dateTime: Instant.ofEpochMilli(1_000) }),
    ]);
    await transactions.saveMany([transaction({ id: 't1' }), transaction({ id: 't2', loanRecordId: 'r1' })]);
    // the EUR records have no stored conversion: they're converted to the loan's USD when read (1 EUR = 1.25 USD)
    await saveRate({ baseCurrency: 'EUR', currency: 'USD', rate: 1.25, manualOverride: false });

    const data = await loadLoanDetails('l1');

    expect(data.loan?.id).toBe('l1');
    expect(data.baseCurrency).toBe('USD');
    expect(data.selectedLoanAccount?.id).toBe('a1');
    expect(data.createLoanTransaction).toBe(true);
    expect(data).toMatchObject({ amountPaid: 125, loanAmountPaid: 25, loanTotalAmount: 1000, missingCurrencies: [] });
    expect(
      data.displayLoanRecords.map((it) => ({
        id: it.loanRecord.id,
        account: it.account?.id ?? null,
        recordCurrency: it.loanRecordCurrencyCode,
        loanCurrency: it.loanCurrencyCode,
        transaction: it.loanRecordTransaction,
      })),
    ).toEqual([
      { id: 'r1', account: 'a2', recordCurrency: 'EUR', loanCurrency: 'USD', transaction: true },
      { id: 'r2', account: null, recordCurrency: 'EUR', loanCurrency: 'USD', transaction: false },
    ]);
  });

  it('a record in another currency without an exchange rate is left out of the amounts (never 1:1)', async () => {
    await accounts.saveMany([account({ id: 'a1', currency: 'USD' }), account({ id: 'jpy', currency: 'JPY' })]);
    await loans.save(loan({ accountId: 'a1' }));
    await loanRecords.saveMany([
      record({ id: 'r1', accountId: 'a1', amount: 100 }),
      record({ id: 'r2', accountId: 'jpy', amount: 5000 }),
    ]);
    const data = await loadLoanDetails('l1');
    expect(data).toMatchObject({ amountPaid: 100, loanTotalAmount: 1000, missingCurrencies: ['JPY'] });
    // the record is still listed
    expect(data.displayLoanRecords.map((it) => it.loanRecord.id)).toEqual(['r1', 'r2']);
  });

  it("uses the base currency without an account; no main transaction; deleted transactions don't count", async () => {
    await loans.save(loan());
    await transactions.save(transaction({ isDeleted: true }));
    const data = await loadLoanDetails('l1');
    expect(data.baseCurrency).toBe('EUR');
    expect(data.selectedLoanAccount).toBeNull();
    expect(data.createLoanTransaction).toBe(false);
  });

  it('has no loan once it is deleted', async () => {
    const data = await loadLoanDetails('missing');
    expect(data.loan).toBeNull();
    expect(data.loanTotalAmount).toBe(0);
    expect(data.createLoanTransaction).toBe(false);
  });
});
