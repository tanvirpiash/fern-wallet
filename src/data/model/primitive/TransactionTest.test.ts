import { describe, expect, it } from 'vitest';
import { Instant } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { AccountId as AccountIdOf } from '../Account';
import {
  Expense as ExpenseOf,
  getFromAccount,
  getFromValue,
  getToAccount,
  Income as IncomeOf,
  TransactionId,
  TransactionMetadata,
  Transfer as TransferOf,
} from '../Transaction';
import { PositiveValue } from '../Value';
import { AssetCode } from './AssetCode';
import { PositiveDouble } from './PositiveDouble';

// companion object
const AccountId = AccountIdOf(UUID.randomUUID());
const ToAccountId = AccountIdOf(UUID.randomUUID());

const Expense = ExpenseOf({
  id: TransactionId(UUID.randomUUID()),
  title: null,
  description: null,
  category: null,
  time: Instant.EPOCH,
  settled: false,
  metadata: TransactionMetadata({
    recurringRuleId: null,
    loanId: null,
    paidForDateTime: null,
    loanRecordId: null,
  }),
  tags: [],
  value: PositiveValue({
    amount: PositiveDouble.unsafe(1.0),
    asset: AssetCode.EUR,
  }),
  account: AccountId,
});

const Income = IncomeOf({
  id: TransactionId(UUID.randomUUID()),
  title: null,
  description: null,
  category: null,
  time: Instant.EPOCH,
  settled: false,
  metadata: TransactionMetadata({
    recurringRuleId: null,
    loanId: null,
    paidForDateTime: null,
    loanRecordId: null,
  }),
  tags: [],
  value: PositiveValue({
    amount: PositiveDouble.unsafe(1.0),
    asset: AssetCode.EUR,
  }),
  account: AccountId,
});

const Transfer = TransferOf({
  id: TransactionId(UUID.randomUUID()),
  title: null,
  description: null,
  category: null,
  time: Instant.EPOCH,
  settled: false,
  metadata: TransactionMetadata({
    recurringRuleId: null,
    loanId: null,
    paidForDateTime: null,
    loanRecordId: null,
  }),
  tags: [],
  fromAccount: AccountId,
  fromValue: PositiveValue({
    amount: PositiveDouble.unsafe(1.0),
    asset: AssetCode.EUR,
  }),
  toValue: PositiveValue({
    amount: PositiveDouble.unsafe(1.0),
    asset: AssetCode.EUR,
  }),
  toAccount: ToAccountId,
});

describe('TransactionTest', () => {
  it('getFromAccount - income', () => {
    // given
    const trn = Income;

    // when
    const accountId = getFromAccount(trn);

    // then
    expect(accountId).toBe(AccountId);
  });

  it('getFromAccount - expense', () => {
    // given
    const trn = Expense;

    // when
    const accountId = getFromAccount(trn);

    // then
    expect(accountId).not.toBeNull();
    expect(accountId).toBe(AccountId);
  });

  it('getFromAccount - transfer', () => {
    // given
    const trn = Transfer;

    // when
    const accountId = getFromAccount(trn);

    // then
    expect(accountId).toBe(AccountId);
  });

  it('getToAccount - income', () => {
    // given
    const trn = Income;

    // when
    const accountId = getToAccount(trn);

    // then
    expect(accountId).toBeNull();
  });

  it('getToAccount - expense', () => {
    // given
    const trn = Expense;

    // when
    const accountId = getToAccount(trn);

    // then
    expect(accountId).toBeNull();
  });

  it('getToAccount - transfer', () => {
    // given
    const trn = Transfer;

    // when
    const accountId = getToAccount(trn);

    // then
    expect(accountId).toBe(ToAccountId);
  });

  it('getFromValue - income', () => {
    // given
    const trn = Income;

    // when
    const value = getFromValue(trn);

    // then
    expect(value).toEqual(Income.value);
  });

  it('getFromValue - expense', () => {
    // given
    const trn = Expense;

    // when
    const value = getFromValue(trn);

    // then
    expect(value).toEqual(Expense.value);
  });

  it('getFromValue - transfer', () => {
    // given
    const trn = Transfer;

    // when
    const value = getFromValue(trn);

    // then
    expect(value).toEqual(Transfer.fromValue);
  });
});
