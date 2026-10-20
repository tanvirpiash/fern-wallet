/**
 * The edit-transaction screen's calls into not-yet-migrated shared code (`runLegacy`): the loan ↔ transaction sync
 * (`LoanTransactionsLogic`), paying a planned payment (`PlannedPaymentsLogic`), creating accounts / categories
 * (`AccountCreator` / `CategoryCreator`), exchange rates (`ExchangeRatesLogic`), the tag list (`TagRepository`, whose
 * in-memory cache decides the list order) and the app's date / time picker dialogs. Goes away with the domain pass.
 */
import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import type { Instant, LocalDate, LocalTime } from '@js-joda/core';
import { LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { runLegacy } from '@ivy/core/legacy';
import type { Category as DomainCategory } from '@ivy/data/model/Category';
import type { Tag } from '@ivy/data/model/Tag';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { TagMapper } from '@ivy/data/repository/mapper/TagMapper';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { Transaction } from '@ivy/features/transactions/data/transactions';
import { toBigDecimal } from '@ivy/java/math';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { AccountCreator } from '@ivy/legacy/domain/deprecated/logic/AccountCreator';
import { DateTimePicker } from '@ivy/ui/time/impl/DateTimePicker';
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
export async function createCategory(data: CreateCategoryData): Promise<DomainCategory | null> {
  let created: DomainCategory | null = null;
  await runLegacy(
    CategoryCreator.Tag.use((creator) =>
      creator.createCategory(data, (it) =>
        Effect.sync(() => {
          created = it;
        }),
      ),
    ),
  );
  return created;
}

/** Kotlin `CategoryCreator.editCategory` */
export async function editCategory(updatedCategory: DomainCategory): Promise<void> {
  await runLegacy(CategoryCreator.Tag.use((creator) => creator.editCategory(updatedCategory, () => Effect.void)));
}

/** Kotlin `AccountCreator.createAccount` */
export async function createAccount(data: CreateAccountData): Promise<void> {
  await runLegacy(AccountCreator.Tag.use((creator) => creator.createAccount(data, () => Effect.void)));
}

// ---------------------------------------------------------------- tags (TagRepository)

/** Kotlin `tagRepository.findAll()` (the repository cache orders the list once it holds every tag). */
export async function findAllTags(): Promise<readonly Tag[]> {
  return runLegacy(TagRepository.Tag.use((repository) => repository.findAll()));
}

/** Kotlin `onTagSearch` body: tags whose name contains the lower-cased, trimmed query; every tag when blank. */
export async function searchTags(query: string, lowerCase: (s: string) => string): Promise<readonly Tag[]> {
  const result = NotBlankTrimmedString.from(lowerCase(query));
  return runLegacy(
    TagRepository.Tag.use((repository) =>
      Result.isSuccess(result) ? repository.findByText(result.success.value) : repository.findAll(),
    ),
  );
}

/** Kotlin `onTagSaved`: creates the tag (lower-cased name); a blank name creates nothing (false). */
export async function createTag(name: string, lowerCase: (s: string) => string): Promise<boolean> {
  const result = NotBlankTrimmedString.from(lowerCase(name));
  if (!Result.isSuccess(result)) return false;
  await runLegacy(
    Effect.gen(function* () {
      const mapper = yield* TagMapper.Tag;
      const repository = yield* TagRepository.Tag;
      yield* repository.save(mapper.createNewTag(undefined, result.success));
    }),
  );
  return true;
}

/** Kotlin `tagRepository.save(tag)` (rename) */
export async function saveTag(tag: Tag): Promise<void> {
  await runLegacy(TagRepository.Tag.use((repository) => repository.save(tag)));
}

/** Kotlin `tagRepository.deleteById(id)`: the tag and all its associations. */
export async function deleteTag(tag: Tag): Promise<void> {
  await runLegacy(TagRepository.Tag.use((repository) => repository.deleteById(tag.id)));
}

// ---------------------------------------------------------------- date / time pickers

function dateTimePicker(): DateTimePicker {
  return appRuntime().runSync(Effect.service(DateTimePicker.Tag));
}

export function pickDate(initialDate: Instant | null, onDatePick: (date: LocalDate) => void): void {
  dateTimePicker().pickDate(initialDate, onDatePick);
}

export function pickTime(initialTime: LocalTime | null, onTimePick: (time: LocalTime) => void): void {
  dateTimePicker().pickTime(initialTime, onTimePick);
}

/** The planned-for date picker (`ivyContext.datePicker`). */
export function pickDueDate(initialDate: LocalDate, onDatePick: (date: LocalDate) => void): void {
  ivyWalletCtx().datePicker(null, null, initialDate, onDatePick);
}
