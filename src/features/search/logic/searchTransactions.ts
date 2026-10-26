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
  /** each transaction's title and description in lower case, made once (a search per keystroke went through all) */
  readonly lowerCaseTexts: readonly (readonly [string | null, string | null])[];
}

export async function loadSearchSource(): Promise<SearchSource> {
  const transactions = await findAllTransactions();
  return {
    transactions,
    tagIds: await allTransactionTagIds(),
    lowerCaseTexts: transactions.map((it) => [it.title?.toLowerCase() ?? null, it.description?.toLowerCase() ?? null]),
  };
}

/** The matching transactions of `source` (`matchesSearch`) with date dividers. */
export function searchIn(source: SearchSource, normalizedQuery: string, baseCurrency: string): Promise<HistoryItem[]> {
  const matching = source.transactions.filter((_, index) => {
    const [title, description] = source.lowerCaseTexts[index] ?? [null, null];
    return title?.includes(normalizedQuery) === true || description?.includes(normalizedQuery) === true;
  });
  return withDateDividers(matching, baseCurrency, source.tagIds);
}

export async function searchTransactions(normalizedQuery: string, baseCurrency: string): Promise<HistoryItem[]> {
  return searchIn(await loadSearchSource(), normalizedQuery, baseCurrency);
}
