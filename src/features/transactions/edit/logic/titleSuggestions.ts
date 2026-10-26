/**
 * Title suggestions while entering a transaction (only used by this screen): titles starting with the typed text,
 * then the titles used in the category, then — while fewer than `SUGGESTIONS_LIMIT` — the titles used in the
 * account; each group most used first (newest first among equally used), words capitalized. One grouped query per
 * group (Kotlin loaded every transaction of the category / account and counted each title with its own query).
 */
import { capitalizeWords } from '@fern/core/text';
import * as transactions from '@fern/features/transactions/data/transactions';
import type { TitleUsage } from '@fern/features/transactions/data/transactions';

export const SUGGESTIONS_LIMIT = 10;

/**
 * The titles as shown (trimmed, words capitalized) without `exclude`, most used first. Stored spellings of one shown
 * title ("lunch", "Lunch ") count together.
 */
function ranked(usages: readonly TitleUsage[], exclude: ReadonlySet<string>): string[] {
  const byTitle = new Map<string, { uses: number; lastUsed: number }>();
  for (const usage of usages) {
    const title = capitalizeWords(usage.title.trim());
    if (title.length === 0 || exclude.has(title)) continue;
    const seen = byTitle.get(title);
    byTitle.set(title, {
      uses: (seen?.uses ?? 0) + usage.uses,
      lastUsed: Math.max(seen?.lastUsed ?? 0, usage.lastUsed),
    });
  }
  return [...byTitle].sort(([, a], [, b]) => b.uses - a.uses || b.lastUsed - a.lastUsed).map(([title]) => title);
}

/** The suggestions for `title` in the category / account (insertion-ordered; never contains `title` itself). */
export async function suggestTitles(
  title: string | null,
  categoryId: string | null,
  accountId: string | null,
): Promise<string[]> {
  const suggestions = new Set<string>();
  const add = (usages: readonly TitleUsage[]) => {
    for (const it of ranked(usages, suggestions)) suggestions.add(it);
  };

  if (title != null && title.length > 0) add(await transactions.titleUsagesStartingWith(title));
  if (categoryId != null) add(await transactions.titleUsagesInCategory(categoryId));
  if (suggestions.size < SUGGESTIONS_LIMIT && accountId != null) {
    add(await transactions.titleUsagesInAccount(accountId));
  }
  return [...suggestions].filter((it) => it !== title);
}
