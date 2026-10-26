/**
 * Transaction search (Kotlin `SearchViewModel.search`): every transaction (`AllTrnsAct` = the repository's
 * `findAll`) whose title or description contains the query (case-insensitive, trimmed), grouped by day with date
 * dividers (`withDateDividers`). The screen loads the transactions once (`loadSearchSource`) and searches them in
 * memory on each query (`searchIn`); Kotlin read the whole table again for every keystroke.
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

/** What a search looks through: every transaction and its tag ids. */
export interface SearchSource {
  readonly transactions: readonly Transaction[];
  readonly tagIds: ReadonlyMap<string, readonly string[]>;
}

export async function loadSearchSource(): Promise<SearchSource> {
  return { transactions: await findAllTransactions(), tagIds: await allTransactionTagIds() };
}

/** The matching transactions of `source` with date dividers. */
export function searchIn(source: SearchSource, normalizedQuery: string, baseCurrency: string): Promise<HistoryItem[]> {
  const matching = source.transactions.filter((it) => matchesSearch(it, normalizedQuery));
  return withDateDividers(matching, baseCurrency, source.tagIds);
}

export async function searchTransactions(normalizedQuery: string, baseCurrency: string): Promise<HistoryItem[]> {
  return searchIn(await loadSearchSource(), normalizedQuery, baseCurrency);
}
