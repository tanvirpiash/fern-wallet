/**
 * Import from another app: where each app's CSV export keeps the transaction fields (Kotlin `CSVMapper` +
 * `RowMapping`), app-specific fix-ups of the mapped transactions, and the raw-text normalization some exports need
 * (Kotlin `CSVNormalizer`). Column numbers are 0-based.
 */
import { TransactionType } from '@fern/features/transactions/data/transactions';
import { toLowerCaseLocal } from '@fern/core/text';
import type { ImportedTransaction, JoinResult, NamedItem } from './csvImporter';
import { ImportType } from './importType';

export interface RowMapping {
  /** null = every row is an expense (Fortune City) */
  readonly type: number | null;
  /** an unknown type is an expense instead of a failed row */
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
  /** the time, when the date column holds only the date */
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
  /** the transaction id column (Fern exports) */
  readonly id: number | null;

  /**
   * @param transaction - the mapped transaction
   * @param category - its category
   * @param csvAmount - the amount as in the CSV file (can be negative)
   */
  readonly transformTransaction: (
    transaction: ImportedTransaction,
    category: NamedItem | null,
    csvAmount: number,
  ) => ImportedTransaction;

  /** Joins rows that belong together (Financisto exports a transfer as two rows). */
  readonly joinTransactions: (transactions: readonly ImportedTransaction[]) => JoinResult;
}

type RequiredKeys = 'amount' | 'account' | 'date' | 'category' | 'title';

function rowMapping(p: Pick<RowMapping, RequiredKeys> & Partial<Omit<RowMapping, RequiredKeys>>): RowMapping {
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
    transformTransaction: (transaction) => transaction,
    joinTransactions: (transactions) => ({ transactions, mergedCount: 0 }),
    ...p,
  };
}

// NOTE: Kotlin never mapped the `id` column ("it fcks up the sync"), so importing a file again duplicated every row.
// Fern has no sync: a Fern export's id is kept, and a row whose id exists is skipped as a duplicate.

/** The mapping for `type`'s export; an app CSV with a "Currency" header is the newer (V2) format. */
export function sourceMapping(type: ImportType, headerRow: string | null): RowMapping {
  switch (type) {
    case ImportType.ORIGINAL_APP:
      return headerRow?.includes('Currency') === true ? originalAppMappingV2() : originalAppMappingV1();
    case ImportType.MONEY_MANAGER:
      return moneyManager();
    case ImportType.WALLET_BY_BUDGET_BAKERS:
      return walletByBudgetBakers();
    case ImportType.SPENDEE:
      return spendee();
    case ImportType.MONEFY:
      return monefy();
    case ImportType.ONE_MONEY:
      return oneMoney();
    case ImportType.BLUE_COINS:
      return blueCoins();
    case ImportType.KTW_MONEY_MANAGER:
      return ktwMoneyManager();
    case ImportType.FORTUNE_CITY:
      return fortuneCity();
    case ImportType.FINANCISTO:
      return financisto();
  }
}

/** Wallet by BudgetBakers separates columns with `;` and uses `,` inside values. */
export function normalizeCsv(rawCsv: string, type: ImportType): string {
  return type === ImportType.WALLET_BY_BUDGET_BAKERS ? rawCsv.replaceAll(',', ' ').replaceAll(';', ',') : rawCsv;
}

function originalAppMappingV1(): RowMapping {
  return rowMapping({
    date: 0,
    title: 1,
    category: 2,
    account: 3,
    amount: 4,
    type: 5,
    transferAmount: 6,
    toAccount: 7,
    description: 8,
    dueDate: 9,
  });
}

function originalAppMappingV2(): RowMapping {
  return rowMapping({
    date: 0,
    title: 1,
    category: 2,
    account: 3,
    amount: 4,
    accountCurrency: 5,
    type: 6,
    transferAmount: 7,
    // Transfer Currency - 8
    toAccount: 9,
    toAmount: 10,
    toAccountCurrency: 11,
    // skip "Receive Currency"
    description: 12,
    dueDate: 13,
    id: 14,
    accountColor: 15,
    accountOrderNum: 16,
    accountIcon: 21,
    categoryColor: 17,
    categoryOrderNum: 18,
    categoryIcon: 22,
    toAccountColor: 19,
    toAccountOrderNum: 20,
    toAccountIcon: 23,
  });
}

/** Money Manager (Realbyte) */
function moneyManager(): RowMapping {
  return rowMapping({
    type: 6,
    amount: 8,
    account: 1,
    date: 0,
    category: 2,
    title: 4,
    description: 7,
    accountCurrency: 9,
  });
}

function walletByBudgetBakers(): RowMapping {
  return rowMapping({
    type: 5,
    amount: 3,
    account: 0,
    accountCurrency: 2,
    date: 9,
    category: 1,
    title: 8,
  });
}

function spendee(): RowMapping {
  return rowMapping({
    date: 0,
    account: 1,
    type: 2,
    category: 3,
    amount: 4,
    accountCurrency: 5,
    title: 6,
  });
}

function monefy(): RowMapping {
  return rowMapping({
    date: 0,
    dateOnlyFormat: 'dd/MM/yyyy',
    account: 1,
    category: 2,
    amount: 3,
    accountCurrency: 4,
    // converted amount = 5, currency = 6
    title: 7,
    // Monefy has no transaction type: the amount's sign tells it
    defaultTypeToExpense: true,
    transformTransaction: (transaction, _category, csvAmount) => ({
      ...transaction,
      type: csvAmount > 0 ? TransactionType.INCOME : TransactionType.EXPENSE,
    }),
  });
}

function oneMoney(): RowMapping {
  return rowMapping({
    date: 0,
    type: 1,
    account: 2,
    category: 3,
    amount: 4,
    accountCurrency: 5,
    title: 9,
  });
}

function ktwMoneyManager(): RowMapping {
  return rowMapping({
    date: 0,
    type: 1,
    category: 2,
    amount: 3,
    accountCurrency: 4,
    title: 5,
    account: 6,
  });
}

function fortuneCity(): RowMapping {
  return rowMapping({
    account: 0,
    category: 1,
    amount: 2,
    accountCurrency: 3,
    date: 4,
    title: 5,
    // no type column: the "Income" category marks income
    transformTransaction: (transaction, category) => ({
      ...transaction,
      type:
        (category != null ? toLowerCaseLocal(category.name) : null) === 'income'
          ? TransactionType.INCOME
          : TransactionType.EXPENSE,
    }),
  });
}

function blueCoins(): RowMapping {
  return rowMapping({
    type: 0,
    date: 1,
    // set time = 2
    title: 3,
    amount: 4,
    accountCurrency: 5,
    // exchangeRate = 6, category group = 7
    category: 8,
    account: 9,
    description: 10,
  });
}

function financisto(): RowMapping {
  return rowMapping({
    date: 0,
    timeOnly: 1,
    account: 2,
    amount: 3,
    transferAmount: 3,
    accountCurrency: 4,
    // original currency amount = 5, original currency = 6
    category: 7,
    // parent transaction = 8
    title: 9,
    type: 10,
    defaultTypeToExpense: true,
    // project = 11
    description: 12,
    // Financisto exports expenses with a negative sign and incomes as positive values
    transformTransaction: (transaction, _category, csvAmount) => ({
      ...transaction,
      type: csvAmount > 0 && transaction.type === TransactionType.EXPENSE ? TransactionType.INCOME : transaction.type,
    }),
    // a transfer is two rows: out of the first account, into the second
    joinTransactions: (transactions) => {
      let mergedCount = 0;
      const list: ImportedTransaction[] = [];
      let i = 0;
      while (i < transactions.length) {
        const t = transactions[i++]!;
        if (t.type === TransactionType.TRANSFER && i < transactions.length) {
          const t2 = transactions[i++]!;
          list.push({ ...t, type: TransactionType.TRANSFER, toAccountId: t2.accountId, toAmount: t2.amount });
          mergedCount++;
        } else {
          list.push(t);
        }
      }
      return { transactions: list, mergedCount };
    },
  });
}
