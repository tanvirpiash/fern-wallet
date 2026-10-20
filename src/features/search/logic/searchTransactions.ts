/**
 * Transaction search (Kotlin `SearchViewModel.search`): every transaction (`AllTrnsAct` = the repository's
 * `findAll`) whose title or description contains the query (case-insensitive, trimmed), grouped by day with date
 * dividers (shared `TrnsWithDateDivsAct`, via `runLegacy`).
 */
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import { runLegacy } from '@ivy/core/legacy';
import { toDomainTransactions } from '@ivy/data/repository/tableModels';
import {
  allTransactionTagIds,
  findAllTransactions,
  type Transaction,
} from '@ivy/features/transactions/logic/transactionRules';
import { TrnsWithDateDivsAct } from '@ivy/wallet/domain/action/transaction/TrnsWithDateDivsAct';

/** The query as Kotlin compares it: `query.lowercase().trim()`. */
export function normalizeQuery(query: string): string {
  return query.toLowerCase().trim();
}

function matchesQuery(text: string | null, normalizedQuery: string): boolean {
  return text?.toLowerCase()?.includes(normalizedQuery) === true;
}

/**
 * Title or description (repository form: trimmed, blank = null) contains the (normalized) query; a blank query
 * matches anything with a title or note.
 */
export function matchesSearch(transaction: Transaction, normalizedQuery: string): boolean {
  return matchesQuery(transaction.title, normalizedQuery) || matchesQuery(transaction.description, normalizedQuery);
}

export async function searchTransactions(
  normalizedQuery: string,
  baseCurrency: string,
): Promise<TransactionHistoryItem[]> {
  const matching = (await findAllTransactions()).filter((it) => matchesSearch(it, normalizedQuery));
  const transactions = await toDomainTransactions(matching, await allTransactionTagIds());
  return runLegacy(
    TrnsWithDateDivsAct.Tag.use((act) => act.invoke(TrnsWithDateDivsAct.Input({ baseCurrency, transactions }))),
  );
}
