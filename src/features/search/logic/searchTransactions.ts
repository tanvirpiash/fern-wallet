/**
 * Transaction search (Kotlin `SearchViewModel.search`): every transaction whose title or description contains the
 * query (case-insensitive, trimmed), grouped by day with date dividers (shared `TrnsWithDateDivsAct`, via
 * `runLegacy`).
 */
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { runLegacy } from '@ivy/core/legacy';
import type { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import type { Transaction } from '@ivy/data/model/Transaction';
import { AllTrnsAct } from '@ivy/wallet/domain/action/transaction/AllTrnsAct';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';

/** The query as Kotlin compares it: `query.lowercase().trim()`. */
export function normalizeQuery(query: string): string {
  return query.toLowerCase().trim();
}

function matchesQuery(text: NotBlankTrimmedString | null, normalizedQuery: string): boolean {
  return text?.value?.toLowerCase()?.includes(normalizedQuery) === true;
}

/** Title or description contains the (normalized) query; a blank query matches anything with a title or note. */
export function matchesSearch(transaction: Transaction, normalizedQuery: string): boolean {
  return matchesQuery(transaction.title, normalizedQuery) || matchesQuery(transaction.description, normalizedQuery);
}

export async function searchTransactions(
  normalizedQuery: string,
  baseCurrency: string,
): Promise<TransactionHistoryItem[]> {
  const all = await runLegacy(AllTrnsAct.Tag.use((act) => act.invoke(undefined)));
  const transactions = all.filter((it) => matchesSearch(it, normalizedQuery));
  return runLegacy(
    TrnsWithDateDivsAct.Tag.use((act) => act.invoke(TrnsWithDateDivsAct.Input({ baseCurrency, transactions }))),
  );
}
