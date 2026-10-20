/**
 * The edit-transaction screen's calls into not-yet-migrated shared code (`runLegacy`): the loan ↔ transaction sync
 * (`LoanTransactionsLogic`), paying a planned payment (`PlannedPaymentsLogic`), creating accounts / categories
 * (`AccountCreator` / `CategoryCreator`), exchange rates (`ExchangeRatesLogic`). Goes away with the domain pass.
 */
import * as Effect from 'effect/Effect';
import { LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { runLegacy } from '@ivy/core/legacy';
import { fromDomainCategory, toDomainCategory } from '@ivy/data/repository/tableModels';
import type { Category } from '@ivy/features/categories/data/categories';
import type { Transaction } from '@ivy/features/transactions/data/transactions';
import { toBigDecimal } from '@ivy/java/math';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { CategoryCreator } from '@ivy/wallet/domain/deprecated/logic/CategoryCreator';
import { ExchangeRatesLogic } from '@ivy/wallet/domain/deprecated/logic/currency/ExchangeRatesLogic';
import { LoanTransactionsLogic } from '@ivy/wallet/domain/deprecated/logic/loantrasactions/LoanTransactionsLogic';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';

// ---------------------------------------------------------------- legacy transaction model

/** The legacy `Transaction` the shared logic takes (`toAmount` defaults to the amount, like `toLegacyDomain`). */
export function toLegacyTransaction(t: Transaction): LegacyTransaction {
  return LegacyTransaction({
    accountId: t.accountId,
    type: t.type,
    amount: toBigDecimal(t.amount),
    toAccountId: t.toAccountId,
    toAmount: toBigDecimal(t.toAmount ?? t.amount),
    title: t.title,
    description: t.description,
    dateTime: t.dateTime,
    categoryId: t.categoryId,
    dueDate: t.dueDate,
    recurringRuleId: t.recurringRuleId,
    paidFor: t.paidForDateTime,
    attachmentUrl: t.attachmentUrl,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: t.isSynced,
    isDeleted: t.isDeleted,
    id: t.id,
  });
}

export function fromLegacyTransaction(t: LegacyTransaction): Transaction {
  return {
    accountId: t.accountId,
    type: t.type,
    amount: t.amount.toDouble(),
    toAccountId: t.toAccountId,
    toAmount: t.toAmount.toDouble(),
    title: t.title,
    description: t.description,
    dateTime: t.dateTime,
    categoryId: t.categoryId,
    dueDate: t.dueDate,
    recurringRuleId: t.recurringRuleId,
    paidForDateTime: t.paidFor,
    attachmentUrl: t.attachmentUrl,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: t.isSynced,
    isDeleted: t.isDeleted,
    id: t.id,
  };
}

// ---------------------------------------------------------------- loans / planned payments

/**
 * Kotlin `LoanTransactionsLogic.updateAssociatedLoanData`: re-syncs the transaction's loan (or loan record) with the
 * edited transaction; `onStart` / `onEnd` bracket the background recalculation.
 */
export function updateAssociatedLoanData(
  transaction: Transaction,
  onStart: () => void,
  onEnd: () => void,
  accountsChanged: boolean,
): Promise<void> {
  return runLegacy(
    LoanTransactionsLogic.Tag.use((logic) =>
      logic.updateAssociatedLoanData(
        toLegacyTransaction(transaction),
        () => Effect.sync(onStart),
        () => Effect.sync(onEnd),
        accountsChanged,
      ),
    ),
  );
}

/**
 * Kotlin `PlannedPaymentsLogic.payOrGetLegacy(transaction, syncTransaction = false)`: pays (expense) / gets (income) the
 * planned payment now. Resolves the paid transaction, or null when it isn't a due planned payment (nothing happens).
 */
export async function payPlannedPayment(transaction: Transaction): Promise<Transaction | null> {
  let paid: Transaction | null = null;
  await runLegacy(
    PlannedPaymentsLogic.Tag.use((logic) =>
      logic.payOrGetLegacy(toLegacyTransaction(transaction), false, undefined, (paidTransaction) =>
        Effect.sync(() => {
          paid = fromLegacyTransaction(paidTransaction);
        }),
      ),
    ),
  );
  return paid;
}

// ---------------------------------------------------------------- exchange rates

/** Kotlin `ExchangeRatesLogic.convertAmount` */
export function convertAmount(
  baseCurrency: string,
  amount: number,
  fromCurrency: string,
  toCurrency: string,
): Promise<number> {
  return runLegacy(
    ExchangeRatesLogic.Tag.use((logic) => logic.convertAmount(baseCurrency, amount, fromCurrency, toCurrency)),
  );
}

// ---------------------------------------------------------------- accounts / categories

/** Kotlin `CategoryCreator.createCategory`: the created category, or null (blank name / failure, logged). */
export async function createCategory(data: CreateCategoryData): Promise<Category | null> {
  let created: Category | null = null;
  await runLegacy(
    CategoryCreator.Tag.use((creator) =>
      creator.createCategory(data, (it) =>
        Effect.sync(() => {
          created = fromDomainCategory(it);
        }),
      ),
    ),
  );
  return created;
}

/** Kotlin `CategoryCreator.editCategory` */
export async function editCategory(updatedCategory: Category): Promise<void> {
  await runLegacy(
    CategoryCreator.Tag.use((creator) => creator.editCategory(toDomainCategory(updatedCategory), () => Effect.void)),
  );
}

/** Kotlin `AccountCreator.createAccount` */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await runLegacy(AccountCreator.Tag.use((creator) => creator.createAccount(data, () => Effect.void)));
}
