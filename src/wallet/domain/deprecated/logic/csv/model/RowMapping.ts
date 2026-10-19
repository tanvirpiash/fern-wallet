import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { Category } from '@ivy/data/model/Category';

export interface RowMapping {
  readonly type: number | null;
  readonly defaultTypeToExpense: boolean;
  readonly amount: number;

  readonly account: number;
  readonly accountCurrency: number | null;
  readonly accountOrderNum: number | null;
  readonly accountColor: number | null;
  readonly accountIcon: number | null;

  readonly date: number;
  readonly dateOnlyFormat: string | null;
  readonly dateTimeFormat: string | null;
  readonly timeOnly: number | null;
  readonly dueDate: number | null;

  readonly transferAmount: number | null;
  readonly toAccount: number | null;
  readonly toAmount: number | null;
  readonly toAccountCurrency: number | null;
  readonly toAccountColor: number | null;
  readonly toAccountOrderNum: number | null;
  readonly toAccountIcon: number | null;

  readonly category: number | null;
  readonly categoryOrderNum: number | null;
  readonly categoryColor: number | null;
  readonly categoryIcon: number | null;

  readonly title: number | null;
  readonly description: number | null;
  readonly id: number | null;

  /**
   * @param transaction - the final mapped transaction
   * @param category - category object because Transaction#categoryId but no Category
   * @param csvAmount - the original amount from the CSV file (can be negative, too)
   */
  readonly transformTransaction: (
    transaction: Transaction,
    category: Category | null,
    csvAmount: number,
  ) => Transaction;

  readonly joinTransactions: (transactions: readonly Transaction[]) => JoinResult;
}

type RowMappingDefaults =
  | 'type'
  | 'defaultTypeToExpense'
  | 'accountCurrency'
  | 'accountOrderNum'
  | 'accountColor'
  | 'accountIcon'
  | 'dateOnlyFormat'
  | 'dateTimeFormat'
  | 'timeOnly'
  | 'dueDate'
  | 'transferAmount'
  | 'toAccount'
  | 'toAmount'
  | 'toAccountCurrency'
  | 'toAccountColor'
  | 'toAccountOrderNum'
  | 'toAccountIcon'
  | 'categoryOrderNum'
  | 'categoryColor'
  | 'categoryIcon'
  | 'description'
  | 'id'
  | 'transformTransaction'
  | 'joinTransactions';

export function RowMapping(
  p: Omit<RowMapping, RowMappingDefaults> & Partial<Pick<RowMapping, RowMappingDefaults>>,
): RowMapping {
  return {
    type: null,
    defaultTypeToExpense: false,
    accountCurrency: null,
    accountOrderNum: null,
    accountColor: null,
    accountIcon: null,
    dateOnlyFormat: null,
    dateTimeFormat: null,
    timeOnly: null,
    dueDate: null,
    transferAmount: null,
    toAccount: null,
    toAmount: null,
    toAccountCurrency: null,
    toAccountColor: null,
    toAccountOrderNum: null,
    toAccountIcon: null,
    categoryOrderNum: null,
    categoryColor: null,
    categoryIcon: null,
    description: null,
    id: null,
    transformTransaction: (transaction, _category, _csvAmount) => transaction,
    joinTransactions: (transactions) => JoinResult({ transactions: transactions, mergedCount: 0 }),
    ...p,
  };
}

export interface JoinResult {
  readonly transactions: readonly Transaction[];
  readonly mergedCount: number;
}

export function JoinResult(p: JoinResult): JoinResult {
  return p;
}
