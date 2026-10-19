import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { ImportType } from '@ivy/legacy/domain/deprecated/logic/csv/model/ImportType';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { JoinResult, RowMapping } from './model/RowMapping';

export class CSVMapper {
  static readonly Tag = Context.Service<CSVMapper>('com.ivy.wallet.domain.deprecated.logic.csv.CSVMapper');
  static readonly layer: Layer.Layer<CSVMapper> = injectable(
    CSVMapper.Tag,
    () => [] as const,
    () => new CSVMapper(),
  );

  constructor() {}

  /** @ExperimentalStdlibApi */
  mapping(type: ImportType, headerRow: string | null): RowMapping {
    switch (type) {
      case ImportType.IVY:
        if (headerRow?.includes('Currency') === true) {
          return this.ivyMappingV2();
        } else {
          return this.ivyMappingV1();
        }

      case ImportType.MONEY_MANAGER:
        return this.moneyManager();
      case ImportType.WALLET_BY_BUDGET_BAKERS:
        return this.walletByBudgetBakers();
      case ImportType.SPENDEE:
        return this.spendee();
      case ImportType.MONEFY:
        return this.monefy();
      case ImportType.ONE_MONEY:
        return this.oneMoney();
      case ImportType.BLUE_COINS:
        return this.blueCoins();
      case ImportType.KTW_MONEY_MANAGER:
        return this.ktwMoneyManager();
      case ImportType.FORTUNE_CITY:
        return this.fortuneCity();
      case ImportType.FINANCISTO:
        return this.financisto();
    }
    throw new Error(`NoWhenBranchMatchedException: ${type.name}`);
  }

  private ivyMappingV1(): RowMapping {
    return RowMapping({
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

      id: null, // Don't map because it fcks up the sync with Insufficient Permission error
    });
  }

  private ivyMappingV2(): RowMapping {
    return RowMapping({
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

      id: null, // 14 - Don't map because it fcks up the sync with Insufficient Permission error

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

  // Praseto - https://play.google.com/store/apps/details?id=com.realbyteapps.moneymanagerfree&hl=en&gl=US
  private moneyManager(): RowMapping {
    return RowMapping({
      type: 6,
      amount: 8,
      account: 1,

      date: 0,
      dueDate: null,

      category: 2,
      title: 4,
      description: 7,
      accountCurrency: 9,

      transferAmount: null,
      toAccount: null,

      id: null,
    });
  }

  // Wallet By BudgetBakers - https://play.google.com/store/apps/details?id=com.droid4you.application.wallet&hl=en&gl=US
  private walletByBudgetBakers(): RowMapping {
    return RowMapping({
      type: 5,
      amount: 3,
      account: 0,
      accountCurrency: 2,

      date: 9,
      dueDate: null,

      category: 1,
      title: 8,
      description: null,

      transferAmount: null,
      toAccount: null,

      id: null,
    });
  }

  private spendee(): RowMapping {
    return RowMapping({
      date: 0,
      account: 1,
      type: 2,
      category: 3,
      amount: 4,
      accountCurrency: 5,
      title: 6,
    });
  }

  private monefy(): RowMapping {
    return RowMapping({
      date: 0,
      dateOnlyFormat: 'dd/MM/yyyy',
      account: 1,
      category: 2,
      amount: 3,
      accountCurrency: 4,
      // converted amount = 5
      // currency = 6
      title: 7,
      defaultTypeToExpense: true, // Monefy doesn't have transaction type, it uses amount +/- sign,

      transformTransaction: (transaction, _category, csvAmount) =>
        // Monefy doesn't have transaction type, it uses amount +/- sign
        ({
          ...transaction,
          type: csvAmount > 0 ? TransactionType.INCOME : TransactionType.EXPENSE,
        }),
    });
  }

  private oneMoney(): RowMapping {
    return RowMapping({
      date: 0,
      type: 1,
      account: 2,
      category: 3,
      amount: 4,
      accountCurrency: 5,
      title: 9,
    });
  }

  private ktwMoneyManager(): RowMapping {
    return RowMapping({
      date: 0,
      type: 1,
      category: 2,
      amount: 3,
      accountCurrency: 4,
      title: 5,
      account: 6,
    });
  }

  private fortuneCity(): RowMapping {
    return RowMapping({
      account: 0,
      category: 1,
      amount: 2,
      accountCurrency: 3,
      date: 4,
      title: 5,

      transformTransaction: (transaction, category, _csvAmount) => ({
        ...transaction,
        type:
          (category != null ? toLowerCaseLocal(category.name.value) : null) === 'income'
            ? TransactionType.INCOME
            : TransactionType.EXPENSE,
      }),
    });
  }

  private blueCoins(): RowMapping {
    return RowMapping({
      type: 0,
      date: 1,
      // set time = 2
      title: 3,
      amount: 4,
      accountCurrency: 5,
      // exchangeRate = 6
      // category group = 7
      category: 8,
      account: 9,
      description: 10,
    });
  }

  /** @ExperimentalStdlibApi */
  private financisto(): RowMapping {
    return RowMapping({
      date: 0,
      timeOnly: 1,
      account: 2,
      amount: 3,
      transferAmount: 3,
      accountCurrency: 4,
      // original currency amount = 5
      // original currency = 6
      category: 7,
      // parent transaction = 8
      title: 9,
      type: 10,
      defaultTypeToExpense: true,
      // project = 11
      description: 12,

      transformTransaction: (transaction, _category, csvAmount) => ({
        ...transaction,
        // Financisto exports expenses with a negative sign and incoming as positive values
        type:
          csvAmount > 0 && transaction.type === TransactionType.EXPENSE
            ? TransactionType.INCOME
            : transaction.type,
      }),

      joinTransactions: (transactions) => {
        let mergedCount = 0;
        // buildList { val it = transactions.listIterator() … }
        const list: Transaction[] = [];
        let i = 0;
        const hasNext = () => i < transactions.length;
        const next = () => transactions[i++];
        while (hasNext()) {
          const t = next();
          if (t.type === TransactionType.TRANSFER && hasNext()) {
            const t2 = next();
            const merged = Transaction({
              id: t.id,
              type: TransactionType.TRANSFER,
              amount: t.amount,
              accountId: t.accountId,
              toAccountId: t2.accountId,
              toAmount: t2.amount,
              dateTime: t.dateTime,
              dueDate: t.dueDate,
              categoryId: t.categoryId,
              title: t.title,
              description: t.description,
            });
            mergedCount++;
            list.push(merged);
          } else {
            list.push(t);
          }
        }
        return JoinResult({
          transactions: list,
          mergedCount: mergedCount,
        });
      },
    });
  }
}
