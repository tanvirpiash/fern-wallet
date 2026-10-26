/**
 * Transaction search (Kotlin `SearchViewModel.search`): every transaction (`AllTrnsAct` = the repository's
 * `findAll`) whose title or description contains the query (case-insensitive, trimmed), grouped by day with date
 * dividers (`withDateDividers`).
 */
import { withDateDividers, type HistoryItem } from '@fern/features/transactions/logic/history';
import {
  allTransactionTagIds,
  findAllTransactions,
  type Transaction,
} from '@fern/features/transactions/logic/transactionRules';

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

export async function searchTransactions(normalizedQuery: string, baseCurrency: string): Promise<HistoryItem[]> {
  const matching = (await findAllTransactions()).filter((it) => matchesSearch(it, normalizedQuery));
  return withDateDividers(matching, baseCurrency, await allTransactionTagIds());
}
