/**
 * Calls into the not-yet-migrated shared domain code used by the report and pie chart screens (`runLegacy`). The
 * screens still render the shared Fern components, which take the legacy models (legacy `Account`/`Transaction`,
 * domain `Category`/`Tag`), so these return them unchanged.
 */
import * as Effect from 'effect/Effect';
import type * as Context from 'effect/Context';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import { runLegacy } from '@ivy/core/legacy';
import type { Category } from '@ivy/data/model/Category';
import type { Tag } from '@ivy/data/model/Tag';
import type { Transaction } from '@ivy/data/model/Transaction';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { TagRepository } from '@ivy/data/repository/TagRepository';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import type { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { type TimePeriod, toRange } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';
import { PlannedPaymentsLogic } from '@ivy/wallet/domain/deprecated/logic/PlannedPaymentsLogic';

/** The app runtime's instance of a legacy service. */
export function legacyService<T>(tag: Context.Service<T, T>): Promise<T> {
  return runLegacy(Effect.service(tag));
}

/** Every account (legacy model, `AccountsAct`). */
export async function loadLegacyAccounts(): Promise<readonly Account[]> {
  const act = await legacyService(AccountsAct.Tag);
  return runLegacy(act.invoke(undefined));
}

/** Every category (domain model, `CategoryRepository.findAll`). */
export async function loadCategories(): Promise<readonly Category[]> {
  const repository = await legacyService(CategoryRepository.Tag);
  return runLegacy(repository.findAll());
}

/** Kotlin `onTagSearch`: tags whose name contains the (lower-cased, trimmed) search text; every tag when blank. */
export async function searchTags(query: string): Promise<readonly Tag[]> {
  const repository = await legacyService(TagRepository.Tag);
  const text = toLowerCaseLocal(query).trim();
  return runLegacy(text.length > 0 ? repository.findByText(text) : repository.findAll());
}

/** Pays (or gets) a planned transaction, or skips it (`PlannedPaymentsLogic.payOrGetLegacy`). */
export async function payOrSkipPlanned(transaction: LegacyTransaction, skip: boolean): Promise<void> {
  const logic = await legacyService(PlannedPaymentsLogic.Tag);
  await runLegacy(logic.payOrGetLegacy(transaction, undefined, skip, () => Effect.void));
}

/** Skips every given planned transaction ("Skip all"). */
export async function skipAllPlanned(transactions: readonly LegacyTransaction[]): Promise<void> {
  const logic = await legacyService(PlannedPaymentsLogic.Tag);
  await runLegacy(logic.payOrGetLegacy(transactions, undefined, true, () => Effect.void));
}

/** Writes the Ivy CSV of `transactions()` to `fileUri` (`ExportCsvUseCase.exportToFile`); failures are ignored. */
export async function exportCsvToFile(
  fileUri: string,
  transactions: () => Promise<readonly Transaction[]>,
): Promise<void> {
  const useCase = await legacyService(ExportCsvUseCase.Tag);
  await runLegacy(useCase.exportToFile(fileUri, () => Effect.promise(transactions)));
}

/** `TimePeriod.toRange` with the app's time services. */
export async function periodRange(period: TimePeriod, startDayOfMonth: number): Promise<FromToTimeRange> {
  const converter = await legacyService(TimeConverter.Tag);
  const provider = await legacyService(TimeProvider.Tag);
  return toRange(period, startDayOfMonth, converter, provider);
}
