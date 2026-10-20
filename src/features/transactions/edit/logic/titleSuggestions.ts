/**
 * Title suggestions while entering a transaction (Kotlin `SmartTitleSuggestionsLogic`, only used by this screen):
 * titles starting with the typed text, then the titles used in the category, then — while fewer than
 * `SUGGESTIONS_LIMIT` — the titles used in the account; each group by most used first, words capitalized.
 */
import { capitalizeWords } from '@ivy/legacy/utils/UtilExt';
import * as transactions from '@ivy/features/transactions/data/transactions';

export const SUGGESTIONS_LIMIT = 10;

/** The distinct, trimmed and word-capitalized titles in row order, without `exclude`. */
function extractUniqueTitles(
  rows: readonly transactions.Transaction[],
  exclude: ReadonlySet<string> | null = null,
): string[] {
  const titles = new Set<string>();
  for (const row of rows) {
    if (row.title == null || row.title.trim().length === 0) continue;
    const title = capitalizeWords(row.title.trim());
    if (exclude == null || !exclude.has(title)) titles.add(title);
  }
  return [...titles];
}

/** Most used first (stable for equal counts). */
async function sortedByMostUsedFirst(
  titles: readonly string[],
  countUses: (title: string) => Promise<number>,
): Promise<string[]> {
  const counts = new Map<string, number>();
  for (const title of titles) counts.set(title, await countUses(title));
  return [...titles].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
}

/** Kotlin `SmartTitleSuggestionsLogic.suggest` (insertion-ordered; never contains `title` itself). */
export async function suggestTitles(
  title: string | null,
  categoryId: string | null,
  accountId: string | null,
): Promise<string[]> {
  const suggestions = new Set<string>();

  if (title != null && title.length > 0) {
    const byTitle = await sortedByMostUsedFirst(
      extractUniqueTitles(await transactions.findAllByTitleMatchingPattern(`${title}%`)),
      (it) => transactions.countByTitleMatchingPattern(`${it}%`),
    );
    for (const it of byTitle) suggestions.add(it);
  }

  if (categoryId != null) {
    const byCategory = await sortedByMostUsedFirst(
      extractUniqueTitles(await transactions.findAllByCategory(categoryId), suggestions),
      (it) => transactions.countByTitleMatchingPatternAndCategoryId(it, categoryId),
    );
    for (const it of byCategory) suggestions.add(it);
  }

  if (suggestions.size < SUGGESTIONS_LIMIT && accountId != null) {
    const byAccount = await sortedByMostUsedFirst(
      extractUniqueTitles(await transactions.findAllByAccount(accountId), suggestions),
      (it) => transactions.countByTitleMatchingPatternAndAccountId(it, accountId),
    );
    for (const it of byAccount) suggestions.add(it);
  }

  return [...suggestions].filter((it) => it !== title);
}
