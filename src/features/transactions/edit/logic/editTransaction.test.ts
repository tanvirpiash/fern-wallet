/**
 * Characterization of the edit-transaction logic (ported from `EditTransactionViewModel`) on an in-memory database:
 * the write / read round trip, plus the shared logic the screen calls. Equivalence evidence: the round-trip cases were
 * compared with the legacy repository path they replace (legacy `Transaction` → `TransactionMapper.toDomain` →
 * `toEntity`, deleted since); their expected rows are that old path's output.
 * One database for the whole file: the tests build on each other's data.
 */
import { Instant, LocalDateTime } from '@js-joda/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { account, category, transaction } from '../../../../../test/featureFixtures';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../../test/db/inMemoryDb';
import * as accounts from '@fern/features/accounts/data/accounts';
import * as categories from '@fern/features/categories/data/categories';
import { createCategory } from '@fern/features/categories/logic/categoryCreator';
import { convertAmount } from '@fern/features/exchange-rates/logic/exchangeRates';
import { saveRates } from '@fern/features/exchange-rates/data/exchangeRates';
import * as loans from '@fern/features/loans/data/loans';
import { LoanType } from '@fern/features/loans/data/loans';
import { updateAssociatedLoanData } from '@fern/features/loans/logic/loanTransactions';
import * as plannedRules from '@fern/features/planned/data/plannedPaymentRules';
import { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import { payOrGet } from '@fern/features/planned/logic/plannedPayments';
import * as settings from '@fern/features/settings/data/settings';
import * as tags from '@fern/features/tags/data/tags';
import * as transactions from '@fern/features/transactions/data/transactions';
import {
  associatedTagIds,
  associateTag,
  createTag,
  deleteTag,
  findAllTags,
  defaultAccountId,
  deleteTransaction,
  duplicateTransaction,
  loadedExchangeRate,
  loadLoanDisplay,
  loadSortedCategories,
  loadTransaction,
  newTransaction,
  nextExchangeRate,
  NO_EXCHANGE_RATE,
  NO_LOAN,
  removeTagAssociation,
  repositoryForm,
  saveTag,
  searchTags,
  transactionToSave,
  TransactionType,
  validateTransaction,
  writeTransaction,
  type ExchangeRateState,
  type Transaction,
} from './editTransaction';

const { INCOME, EXPENSE, TRANSFER } = TransactionType;
const USD = '0a000000-0000-0000-0000-0000000000a1';
const USD2 = '0a000000-0000-0000-0000-0000000000a2';
const EUR = '0a000000-0000-0000-0000-0000000000a3';
const DELETED = '0a000000-0000-0000-0000-0000000000a4';
const BLANK = '0a000000-0000-0000-0000-0000000000a5';
const FOOD = '0c000000-0000-0000-0000-0000000000c1';
const T2020 = Instant.parse('2020-06-15T10:00:00Z');
const T2030 = Instant.parse('2030-01-01T09:00:00Z');

const usd = account(USD, 'USD', 0);
const usd2 = account(USD2, 'USD', 1);
const eur = account(EUR, 'EUR', 2);

/** Comparable plain values of a transaction row (dates as epoch millis). */
function plain(t: object | null): Record<string, unknown> | null {
  if (t == null) return null;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(t)) {
    if (k === '_tag' || k === 'date' || k === 'time' || k === 'tags') continue;
    out[k === 'paidFor' ? 'paidForDateTime' : k] = v instanceof Instant ? v.toEpochMilli() : v;
  }
  return out;
}

describe('edit transaction logic', () => {
  beforeAll(async () => {
    await openInMemoryDatabase();
    await settings.save({
      theme: settings.Theme.AUTO,
      currency: 'USD',
      bufferAmount: 0,
      name: '',
      isSynced: false,
      isDeleted: false,
      id: '05000000-0000-0000-0000-000000000001',
    });
    await accounts.saveMany([
      usd,
      usd2,
      eur,
      { ...account(DELETED, 'USD', 3), isDeleted: true },
      { ...account(BLANK, 'USD', 4), name: '   ' },
    ]);
    await categories.saveMany([category(FOOD, 'Food', 0), category('0c000000-0000-0000-0000-0000000000c2', 'bar', 1)]);
    await saveRates([{ baseCurrency: 'USD', currency: 'EUR', rate: 0.5, manualOverride: false }]);
  });

  afterAll(() => closeInMemoryDatabase());

  describe('repository round trip (= the old TransactionMapper path)', () => {
    const cases: Record<string, Transaction> = {
      'settled expense, padded / blank texts': transaction(EXPENSE, USD, 12.5, FOOD, {
        title: '  Lunch  ',
        description: '   ',
        dateTime: T2020,
        toAmount: 99,
        attachmentUrl: 'file://x',
      }),
      'income with a stray destination': transaction(INCOME, USD, 3, null, { toAccountId: USD2, dateTime: T2020 }),
      'planned payment': transaction(EXPENSE, USD, 4, FOOD, { dateTime: null, dueDate: T2030, recurringRuleId: 'r1' }),
      'paid planned payment keeps only the date': transaction(EXPENSE, USD, 4, FOOD, {
        dateTime: T2020,
        dueDate: T2030,
        paidForDateTime: T2030,
      }),
      'transfer with converted amount': transaction(TRANSFER, USD, 10, null, {
        toAccountId: EUR,
        toAmount: 5,
        dateTime: T2020,
      }),
      'transfer, invalid converted amount → amount': transaction(TRANSFER, USD, 10, null, {
        toAccountId: USD2,
        toAmount: 0,
        dateTime: T2020,
      }),
      'loan record transaction': transaction(EXPENSE, USD, 8, null, {
        loanId: 'l1',
        loanRecordId: 'lr1',
        dateTime: T2020,
      }),
      'zero amount': transaction(EXPENSE, USD, 0, null, { dateTime: T2020 }),
      'negative amount': transaction(EXPENSE, USD, -1, null, { dateTime: T2020 }),
      'no date and no due date': transaction(EXPENSE, USD, 1, null, { dateTime: null }),
      'deleted transaction': transaction(EXPENSE, USD, 1, null, { isDeleted: true }),
      'unknown account': transaction(EXPENSE, 'nope', 1, null),
      'deleted account': transaction(EXPENSE, DELETED, 1, null),
      'account with a blank name': transaction(EXPENSE, BLANK, 1, null),
      'transfer without destination': transaction(TRANSFER, USD, 1, null),
      'self transfer': transaction(TRANSFER, USD, 1, null, { toAccountId: USD }),
      'transfer to a deleted account': transaction(TRANSFER, USD, 1, null, { toAccountId: DELETED }),
    };

    /** The saved row as changes to the input (the old `TransactionMapper` path's output); null = not saved. */
    const saved: Record<string, Partial<Transaction> | null> = {
      'settled expense, padded / blank texts': {
        title: 'Lunch',
        description: null,
        toAmount: null,
        attachmentUrl: null,
        isSynced: true,
      },
      'income with a stray destination': { toAccountId: null, toAmount: null, isSynced: true },
      'planned payment': { toAmount: null, isSynced: true },
      'paid planned payment keeps only the date': { dueDate: null, toAmount: null, isSynced: true },
      'transfer with converted amount': { isSynced: true },
      'transfer, invalid converted amount → amount': { toAmount: 10, isSynced: true },
      'loan record transaction': { toAmount: null, isSynced: true },
    };

    for (const [name, t] of Object.entries(cases)) {
      it(name, async () => {
        const input = { ...t, toAmount: t.toAmount ?? t.amount }; // the legacy model always had a toAmount
        const changes = saved[name] ?? null;
        expect(plain(await repositoryForm(input))).toEqual(changes != null ? plain({ ...input, ...changes }) : null);
      });
    }

    it('an infinite amount is rejected too (PositiveDouble)', async () => {
      const t = transaction(EXPENSE, USD, Number.POSITIVE_INFINITY, null, { dateTime: T2020 });
      expect(await repositoryForm(t)).toBeNull();
    });

    it('writeTransaction writes the mapped row (isSynced 1, no attachment); invalid ones not at all', async () => {
      const t = cases['settled expense, padded / blank texts']!;
      await writeTransaction(t);
      expect(await transactions.findById(t.id)).toEqual({
        ...t,
        title: 'Lunch',
        description: null,
        toAmount: null,
        attachmentUrl: null,
        isSynced: true,
      });
      const zero = cases['zero amount']!;
      await writeTransaction(zero);
      expect(await transactions.findById(zero.id)).toBeNull();
    });

    it('loadTransaction reads through the same mapping (toAmount defaults to the amount)', async () => {
      const t = transaction(INCOME, USD, 7, FOOD, { dateTime: T2020, toAmount: 3, attachmentUrl: 'a' });
      await transactions.save(t);
      expect(await loadTransaction(t.id)).toEqual({ ...t, toAmount: 7, attachmentUrl: null, isSynced: true });
      const broken = transaction(EXPENSE, USD, 0, null, { dateTime: T2020 });
      await transactions.save(broken);
      expect(await loadTransaction(broken.id)).toBeNull();
      expect(await loadTransaction('missing')).toBeNull();
    });
  });

  describe('start', () => {
    it('newTransaction: zero amounts, the screen category / type, a fresh id', () => {
      const a = newTransaction(USD, FOOD, INCOME);
      expect(a).toMatchObject({ accountId: USD, categoryId: FOOD, type: INCOME, amount: 0, toAmount: 0 });
      expect(a.dateTime).toBeNull();
      expect(newTransaction(USD, null, EXPENSE).id).not.toBe(a.id);
    });

    it('defaultAccountId: screen account, else the last selected (if it exists), else the first', () => {
      const args = { initialTransactionId: null, type: EXPENSE, accountId: null, categoryId: null };
      const list = [usd, usd2];
      expect(defaultAccountId({ ...args, accountId: 'x' }, list, USD2)).toBe('x');
      expect(defaultAccountId(args, list, USD2)).toBe(USD2);
      expect(defaultAccountId(args, list, 'gone')).toBe(USD);
      expect(defaultAccountId(args, list, null)).toBe(USD);
      expect(() => defaultAccountId(args, [], null)).toThrow();
    });

    it('categories by orderNum, or by name (case-sensitive) when sorting ascending', async () => {
      expect((await loadSortedCategories(false)).map((c) => c.name)).toEqual(['Food', 'bar']);
      expect((await loadSortedCategories(true)).map((c) => c.name)).toEqual(['Food', 'bar']);
      await categories.save(category('0c000000-0000-0000-0000-0000000000c3', 'Apple', 2));
      expect((await loadSortedCategories(true)).map((c) => c.name)).toEqual(['Apple', 'Food', 'bar']);
      expect((await loadSortedCategories(false)).map((c) => c.name)).toEqual(['Food', 'bar', 'Apple']);
    });
  });

  describe('exchange rate card', () => {
    it('loaded transfer: the precise rate toAmount / amount; card when the currencies differ', () => {
      const t = transaction(TRANSFER, USD, 3, null, { toAccountId: EUR, toAmount: 50 });
      expect(loadedExchangeRate(t, [usd, eur], usd, 'USD')).toEqual({
        showCard: true,
        exchangeRate: 16.666666666666668, // 50 / 3 (Kotlin kept the scale of toAmount: 16.7)
        convertedAmount: 50,
        toCurrencyCode: 'EUR',
        fromCurrencyCode: 'USD',
      });
      const same = transaction(TRANSFER, USD, 4, null, { toAccountId: USD2, toAmount: 4 });
      expect(loadedExchangeRate(same, [usd, usd2], usd, 'USD').showCard).toBe(false);
      expect(loadedExchangeRate(transaction(EXPENSE, USD, 1, null), [usd], usd, 'USD')).toBe(NO_EXCHANGE_RATE);
    });

    const convert = async (_base: string, amount: number, from: string, to: string) =>
      from === 'USD' && to === 'EUR' ? amount * 0.5 : amount * 3;
    const base = {
      current: NO_EXCHANGE_RATE,
      toAccount: eur,
      fromAccount: usd,
      amount: 10,
      baseCurrency: 'USD',
      exchangeRate: null,
      resetRate: false,
    };

    it('no card without two accounts in different currencies (nothing to save)', async () => {
      expect(await nextExchangeRate({ ...base, toAccount: null }, convert)).toEqual({
        state: NO_EXCHANGE_RATE,
        save: false,
      });
      expect(await nextExchangeRate({ ...base, toAccount: usd2 }, convert)).toEqual({
        state: NO_EXCHANGE_RATE,
        save: false,
      });
    });

    it('rate: explicit > kept custom rate (same currencies) > converted', async () => {
      const fresh = await nextExchangeRate(base, convert);
      expect(fresh).toEqual({
        state: {
          showCard: true,
          toCurrencyCode: 'EUR',
          fromCurrencyCode: 'USD',
          exchangeRate: 0.5,
          convertedAmount: 5,
        },
        save: true,
      });
      const custom: ExchangeRateState = { ...fresh.state, exchangeRate: 0.8 };
      expect((await nextExchangeRate({ ...base, current: custom, amount: 20 }, convert)).state).toMatchObject({
        exchangeRate: 0.8,
        convertedAmount: 16,
      });
      expect((await nextExchangeRate({ ...base, current: custom, resetRate: true }, convert)).state.exchangeRate).toBe(
        0.5,
      );
      expect((await nextExchangeRate({ ...base, current: custom, exchangeRate: 2 }, convert)).state).toMatchObject({
        exchangeRate: 2,
        convertedAmount: 20,
      });
      const reversed = await nextExchangeRate({ ...base, toAccount: usd, fromAccount: eur, current: custom }, convert);
      expect(reversed.state.exchangeRate).toBe(3); // other direction: not the custom rate
    });

    it("a loaded transfer's rate keeps its precision (Kotlin `/` kept toAmount's scale: 6.7 / 1000.0 = 0.0)", () => {
      const jpy = account(BLANK, 'JPY', 5);
      const trn = transaction(TRANSFER, BLANK, 1000, null, { toAccountId: USD, toAmount: 6.7 });
      expect(loadedExchangeRate(trn, [jpy, usd], jpy, 'JPY').exchangeRate).toBe(0.0067);
      const trn2 = transaction(TRANSFER, USD, 100, null, { toAccountId: BLANK, toAmount: 15023 });
      expect(loadedExchangeRate(trn2, [jpy, usd], usd, 'USD').exchangeRate).toBe(150.23);
    });

    it('the converted amount is whole cents of the destination currency (HALF_EVEN), no float residue', async () => {
      const at = async (amount: number, exchangeRate: number, toAccount = eur) =>
        (await nextExchangeRate({ ...base, amount, exchangeRate, toAccount }, convert)).state.convertedAmount;
      expect(await at(100, 0.92293493)).toBe(92.29);
      expect(await at(10.1, 1.1)).toBe(11.11);
      expect(await at(0.25, 0.5)).toBe(0.12);
      expect(await at(0.35, 0.5)).toBe(0.18);
      // crypto keeps its decimals
      expect(await at(100, 0.0000094339, account(BLANK, 'BTC', 5))).toBe(0.00094339);
      // the destination currency's own decimals (user decision 2026-10-25; was 2 for every fiat currency)
      expect(await at(10, 150.25, account(BLANK, 'JPY', 5))).toBe(1502);
      expect(await at(10, 150.35, account(BLANK, 'JPY', 5))).toBe(1504);
      expect(await at(10, 0.30755, account(BLANK, 'KWD', 5))).toBe(3.076);
    });

    it('no stored rate: the card starts empty (no 1:1 converted amount) until the user sets a rate', async () => {
      const noRate = async () => null;
      const empty = await nextExchangeRate(base, noRate);
      expect(empty).toEqual({
        state: {
          showCard: true,
          toCurrencyCode: 'EUR',
          fromCurrencyCode: 'USD',
          exchangeRate: null,
          convertedAmount: null,
        },
        save: true,
      });
      // a changed amount keeps it empty; a set rate converts
      expect((await nextExchangeRate({ ...base, current: empty.state, amount: 20 }, noRate)).state.exchangeRate).toBe(
        null,
      );
      expect((await nextExchangeRate({ ...base, exchangeRate: 0.9 }, noRate)).state.convertedAmount).toBe(9);
    });

    it('convertAmount (Kotlin ExchangeRatesLogic)', async () => {
      expect(await convertAmount('USD', 10, 'USD', 'EUR')).toBe(5);
      expect(await convertAmount('USD', 10, 'EUR', 'USD')).toBe(20);
    });
  });

  describe('save', () => {
    const values = {
      account: usd,
      toAccount: null,
      convertedAmount: null,
      title: '  Coffee ',
      description: ' hot ',
      amount: 3,
      type: EXPENSE,
      dueDate: null,
      paidFor: null,
      categoryId: FOOD,
    };
    const now = Instant.parse('2024-01-02T03:04:05Z');

    it('copies the screen values; no date and no due date → now', () => {
      const loaded = newTransaction(USD2, null, INCOME);
      expect(transactionToSave(loaded, values, now)).toEqual({
        ...loaded,
        accountId: USD,
        toAccountId: null,
        toAmount: 3,
        title: 'Coffee',
        description: 'hot',
        amount: 3,
        type: EXPENSE,
        dueDate: null,
        paidForDateTime: null,
        dateTime: now,
        categoryId: FOOD,
        isSynced: false,
      });
      expect(transactionToSave({ ...loaded, dateTime: T2020 }, values, now).dateTime).toBe(T2020);
      expect(transactionToSave(loaded, { ...values, dueDate: T2030 }, now).dateTime).toBeNull();
      expect(
        transactionToSave(loaded, { ...values, toAccount: eur, convertedAmount: 1.5, type: TRANSFER }, now),
      ).toMatchObject({ toAccountId: EUR, toAmount: 1.5 });
      expect(() => transactionToSave(loaded, { ...values, account: null }, now)).toThrow('no accountId');
    });

    it('validation: transfers need a different destination; zero amount is silently invalid', () => {
      expect(validateTransaction(TRANSFER, usd, { ...usd }, 1)).toBe(
        'msg_source_account_destination_account_same_for_transfer',
      );
      expect(validateTransaction(TRANSFER, null, null, 1)).toBe(
        'msg_source_account_destination_account_same_for_transfer',
      );
      expect(validateTransaction(TRANSFER, usd, null, 1)).toBe('msg_select_account_to_transfer');
      expect(validateTransaction(TRANSFER, usd, { ...usd, name: 'renamed' }, 1)).toBe('ok');
      expect(validateTransaction(EXPENSE, usd, usd, 1)).toBe('ok');
      expect(validateTransaction(EXPENSE, usd, null, 0)).toBe('zeroAmount');
    });
  });

  describe('loans', () => {
    it('loan / loan record captions and warnings', async () => {
      await loans.save({
        name: 'Car loan',
        amount: 100,
        type: LoanType.BORROW,
        color: 0,
        icon: null,
        orderNum: 0,
        accountId: USD,
        note: null,
        isSynced: false,
        isDeleted: false,
        dateTime: LocalDateTime.of(2020, 1, 1, 0, 0),
        id: 'loan1',
      });
      expect(await loadLoanDisplay(transaction(EXPENSE, USD, 1, null))).toBe(NO_LOAN);
      expect(await loadLoanDisplay(transaction(EXPENSE, USD, 1, null, { loanId: 'missing' }))).toBe(NO_LOAN);
      expect(await loadLoanDisplay(transaction(EXPENSE, USD, 1, null, { loanId: 'loan1' }))).toEqual({
        isLoan: true,
        isLoanRecord: false,
        loanCaption: '* This transaction is associated with Loan : Car loan',
        loanWarningDescription: expect.stringContaining('Car loan'),
      });
      expect(
        await loadLoanDisplay(transaction(EXPENSE, USD, 1, null, { loanId: 'loan1', loanRecordId: 'r' })),
      ).toMatchObject({
        isLoanRecord: true,
        loanCaption: '* This transaction is associated with a Loan Record of Loan : Car loan',
      });
    });

    it('updateAssociatedLoanData resolves (Kotlin LoanTransactionsLogic)', async () => {
      const t = transaction(INCOME, USD, 100, null, { loanId: 'loan1', dateTime: T2020 });
      await transactions.save(t);
      await expect(
        updateAssociatedLoanData(
          t,
          () => {},
          () => {},
          false,
        ),
      ).resolves.toBeUndefined();
    });
  });

  describe('planned payments', () => {
    it('payPlannedPayment: pays a due planned payment now (paidFor = due date); null otherwise', async () => {
      await plannedRules.save({
        startDate: T2030,
        intervalN: null,
        intervalType: IntervalType.DAY,
        oneTime: true,
        type: EXPENSE,
        accountId: USD,
        amount: 4,
        categoryId: null,
        title: null,
        description: null,
        isSynced: false,
        isDeleted: false,
        id: 'rule1',
      });
      const planned = transaction(EXPENSE, USD, 4, null, { dateTime: null, dueDate: T2030, recurringRuleId: 'rule1' });
      await transactions.save(planned);
      const paid = await payOrGet(planned);
      expect(paid).toMatchObject({ id: planned.id, dueDate: null, paidForDateTime: T2030, isSynced: false });
      expect(paid?.dateTime).not.toBeNull();
      expect(await transactions.findById(planned.id)).toMatchObject({ dueDate: null, paidForDateTime: T2030 });
      expect(await plannedRules.findById('rule1')).toBeNull(); // paid one-time rule deleted
      expect(await payOrGet(transaction(EXPENSE, USD, 1, null))).toBeNull();
    });
  });

  describe('tags, delete, duplicate', () => {
    const lower = (s: string) => s.toLowerCase();

    it('create / search / rename / delete tags (TagRepository)', async () => {
      expect(await createTag('   ', lower)).toBe(false);
      expect(await createTag(' Trip ', lower)).toBe(true);
      expect(await createTag('Work', lower)).toBe(true);
      const all = await findAllTags();
      expect(all.map((it) => it.name).sort()).toEqual(['trip', 'work']);
      expect((await searchTags(' TR ', lower)).map((it) => it.name)).toEqual(['trip']);
      expect(await searchTags('  ', lower)).toHaveLength(2);
      const work = all.find((it) => it.name === 'work')!;
      await saveTag({ ...work, name: 'office' });
      expect((await tags.findById(work.id))?.name).toBe('office');
    });

    it('associations, duplicate (new id, now, existing tags) and delete', async () => {
      const list = await findAllTags();
      const trip = list.find((it) => it.name === 'trip');
      const office = list.find((it) => it.name === 'office');
      const t = transaction(EXPENSE, USD, 9, FOOD, { dateTime: T2020, title: 'Taxi' });
      await writeTransaction(t);
      await associateTag(t.id, trip!.id);
      await associateTag(t.id, office!.id);
      await associateTag(t.id, office!.id); // replace, no duplicate
      expect((await associatedTagIds(t.id)).sort()).toEqual([trip!.id, office!.id].sort());
      await removeTagAssociation(t.id, office!.id);
      expect(await associatedTagIds(t.id)).toEqual([trip!.id]);

      const now = Instant.parse('2024-05-05T05:05:05Z');
      const copyId = await duplicateTransaction(t, [trip!.id, 'gone'], now);
      expect(copyId).not.toBe(t.id);
      expect(await transactions.findById(copyId)).toMatchObject({ title: 'Taxi', amount: 9, dateTime: now });
      expect(await associatedTagIds(copyId)).toEqual([trip!.id]);

      await deleteTag(trip!.id);
      expect(await associatedTagIds(copyId)).toEqual([]);

      await deleteTransaction(t.id);
      expect(await transactions.findById(t.id)).toBeNull();
    });

    it('createCategory returns the created category (null for a blank name)', async () => {
      const created = await createCategory({ name: ' Gym ', color: 0xff00ff00 | 0, icon: null });
      expect(created?.name).toBe('Gym');
      expect((await categories.findById(created!.id))?.name).toBe('Gym');
      expect(await createCategory({ name: ' ', color: 0, icon: null })).toBeNull();
    });
  });
});
