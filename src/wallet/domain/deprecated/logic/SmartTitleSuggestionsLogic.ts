import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { nn } from '@ivy/kotlin/Kotlin';
import { getOrDefault, sortedByDescending } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TransactionDao } from '@ivy/data/db/dao/read/TransactionDao';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/TransactionExt';
import { capitalizeWords } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';

export const SUGGESTIONS_LIMIT = 10;

/** @deprecated Use FP style, look into `domain.fp` package */
export class SmartTitleSuggestionsLogic {
  static readonly Tag = Context.Service<SmartTitleSuggestionsLogic>('com.ivy.wallet.domain.deprecated.logic.SmartTitleSuggestionsLogic');
  static readonly layer: Layer.Layer<SmartTitleSuggestionsLogic> = injectable(
    SmartTitleSuggestionsLogic.Tag,
    () => [TransactionDao] as const,
    (transactionDao) => new SmartTitleSuggestionsLogic(transactionDao),
  );

  constructor(private readonly transactionDao: TransactionDao) {}

  /**
   * Suggests titles based on:
   * - title match
   * - most used titles for categories
   * - if suggestions.size < SUGGESTIONS_LIMIT most used titles for accounts
   */
  suggest(
    title: string | null,
    categoryId: UUID | null,
    accountId: UUID | null,
  ): Effect.Effect<ReadonlySet<string>> {
    return Effect.gen({ self: this }, function* () {
      const suggestions = new Set<string>();

      if (title != null && title.length > 0) {
        // suggest by title
        const suggestionsByTitle = yield* sortedByMostUsedFirst(
          extractUniqueTitles(
            (yield* this.transactionDao.findAllByTitleMatchingPattern(`${title}%`))
              .map((it) => toLegacyDomain(it)),
          ),
          (it) => this.transactionDao.countByTitleMatchingPattern(`${it}%`),
        );

        for (const it of suggestionsByTitle) suggestions.add(it);
      }

      if (categoryId != null) {
        // suggest by category
        // all titles used for the specific category
        // ordered by N times used

        const suggestionsByCategory = yield* sortedByMostUsedFirst(
          extractUniqueTitles(
            (yield* this.transactionDao.findAllByCategory(categoryId))
              .map((it) => toLegacyDomain(it)),
            // exclude already suggested suggestions so they're ordered by priority at the end
            suggestions,
          ),
          (it) =>
            this.transactionDao.countByTitleMatchingPatternAndCategoryId(
              it, // pattern
              categoryId,
            ),
        );

        for (const it of suggestionsByCategory) suggestions.add(it);
      }

      if (suggestions.size < SUGGESTIONS_LIMIT && accountId != null) {
        // last resort, suggest by account
        // all titles used for the specific account
        // ordered by N times used

        const suggestionsByAccount = yield* sortedByMostUsedFirst(
          extractUniqueTitles(
            (yield* this.transactionDao.findAllByAccount(accountId))
              .map((it) => toLegacyDomain(it)),
            // exclude already suggested suggestions so they're ordered by priority at the end
            suggestions,
          ),
          (it) =>
            this.transactionDao.countByTitleMatchingPatternAndAccountId(
              it, // pattern
              accountId,
            ),
        );

        for (const it of suggestionsByAccount) suggestions.add(it);
      }

      return new Set(
        [...suggestions]
          .filter((it) => it !== title),
      );
    });
  }
}

/** @deprecated Use FP style, look into `domain.fp` package */
function extractUniqueTitles(
  self: readonly Transaction[],
  excludeSuggestions: ReadonlySet<string> | null = null,
): ReadonlySet<string> {
  return new Set(
    self
      .filter((it) => isNotNullOrBlank(it.title))
      .map((it) => capitalizeWords(nn(it.title).trim()))
      .filter((it) => excludeSuggestions == null || !excludeSuggestions.has(it)),
  );
}

/** @deprecated Use FP style, look into `domain.fp` package */
function sortedByMostUsedFirst(
  self: ReadonlySet<string>,
  countUses: (title: string) => Effect.Effect<number>,
): Effect.Effect<ReadonlySet<string>> {
  return Effect.gen(function* () {
    const titleCountMap = new Map<string, number>();
    for (const it of self) {
      titleCountMap.set(it, yield* countUses(it));
    }

    const sortedSuggestions = new Set(
      sortedByDescending(self, (it) => getOrDefault(titleCountMap, it, 0)),
    );

    return sortedSuggestions;
  });
}
