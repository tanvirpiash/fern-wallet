import { beforeEach, describe, expect, it } from 'vitest';
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { resetTo } from '@fern/navigation/routing';
import {
  EditPlannedScreen,
  EditTransactionScreen,
  LoanDetailsScreen,
  PieChartStatisticScreen,
  Routes,
  TransactionsScreen,
} from '@fern/navigation/Screens';
import { routerStub } from './stubs/expo-router';
import type { TransactionItem } from '@fern/features/transactions/logic/transactionItem';

type HrefObject = { pathname: string; params: Record<string, string> };
const asObject = (h: unknown): HrefObject => h as HrefObject;

describe('Routes', () => {
  it('encodes only the set arguments and decodes them back with the Kotlin defaults', () => {
    const href = asObject(Routes.editTransaction.href({ initialTransactionId: null, type: TransactionType.EXPENSE }));
    expect(href).toEqual({ pathname: '/edit-transaction', params: { type: 'EXPENSE' } });
    expect(Routes.editTransaction.decode(href.params)).toEqual(
      EditTransactionScreen({ initialTransactionId: null, type: TransactionType.EXPENSE }),
    );
  });

  it('round-trips every argument type', () => {
    const planned = EditPlannedScreen({
      plannedPaymentRuleId: 'r-1',
      type: TransactionType.INCOME,
      amount: 12.5,
      accountId: 'a-1',
      title: 'Rent & co?',
    });
    expect(Routes.editPlanned.decode(asObject(Routes.editPlanned.href(planned)).params)).toEqual(planned);

    const loan = LoanDetailsScreen({ loanId: 'l-1' });
    expect(Routes.loanDetails.decode(asObject(Routes.loanDetails.href(loan)).params)).toEqual(loan);

    const trns = TransactionsScreen({
      categoryId: 'c-1',
      unspecifiedCategory: true,
      transactionType: TransactionType.TRANSFER,
      accountIdFilterList: ['a-1', 'a-2'],
    });
    expect(Routes.transactions.decode(asObject(Routes.transactions.href(trns)).params)).toEqual(trns);
  });

  it('passes transaction lists by reference', () => {
    const transactions = [{ id: 't-1' }, { id: 't-2' }] as unknown as TransactionItem[];
    const pie = PieChartStatisticScreen({ type: TransactionType.EXPENSE, transactions, accountList: ['a-1'] });
    const params = asObject(Routes.pieChart.href(pie)).params;
    expect(params.transactions).toMatch(/^\d+$/);
    const decoded = Routes.pieChart.decode(params);
    expect(decoded.transactions).toBe(transactions);
    expect(decoded).toEqual(pie);
    // a payload that's gone (e.g. app restarted on that route) decodes as empty, like the Kotlin default
    expect(Routes.pieChart.decode({ ...params, transactions: '999999' }).transactions).toEqual([]);
  });

  it('rejects an unknown enum value', () => {
    expect(() => Routes.editTransaction.decode({ type: 'NOPE' })).toThrow(/Invalid route param/);
  });
});

describe('resetTo', () => {
  beforeEach(() => routerStub.reset());

  it('dismisses to the root and replaces it (Kotlin resetBackStack + navigateTo)', () => {
    routerStub.stack = ['/main', '/settings', '/drive-backup'];
    resetTo(Routes.onboarding);
    expect(routerStub.calls).toEqual(['dismissAll', 'replace /onboarding']);
    expect(routerStub.stack).toEqual(['/onboarding']);
  });

  it('only replaces when nothing can be dismissed', () => {
    routerStub.stack = ['/onboarding'];
    resetTo(Routes.main);
    expect(routerStub.calls).toEqual(['replace /main']);
  });
});
