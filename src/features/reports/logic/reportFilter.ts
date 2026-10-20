/**
 * The report filter (Kotlin `ReportFilter` + `validate()`): what the report includes. Built in the filter sheet,
 * applied by the report screen. Not persisted.
 */
import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { TagId } from '@ivy/data/model/Tag';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';

export interface ReportFilter {
  readonly trnTypes: readonly TransactionType[];
  readonly period: TimePeriod | null;
  readonly accounts: readonly Account[];
  /** may contain the screen's "Unspecified" pseudo category (= transactions without a category) */
  readonly categories: readonly Category[];
  readonly currency: string;
  readonly minAmount: number | null;
  readonly maxAmount: number | null;
  readonly includeKeywords: readonly string[];
  readonly excludeKeywords: readonly string[];
  readonly includedTags: readonly TagId[];
  readonly excludedTags: readonly TagId[];
}

/** Kotlin `ReportFilter.emptyFilter(baseCurrency)` */
export function emptyFilter(baseCurrency: string): ReportFilter {
  return {
    trnTypes: [],
    period: null,
    accounts: [],
    categories: [],
    currency: baseCurrency,
    includeKeywords: [],
    excludeKeywords: [],
    minAmount: null,
    maxAmount: null,
    includedTags: [],
    excludedTags: [],
  };
}

/** A filter needs a type, a period, an account and a category; `min ≤ max` when both are set. */
export function validate(filter: ReportFilter): boolean {
  if (filter.trnTypes.length === 0) return false;
  if (filter.period == null) return false;
  if (filter.accounts.length === 0) return false;
  if (filter.categories.length === 0) return false;
  if (filter.minAmount != null && filter.maxAmount != null && filter.minAmount > filter.maxAmount) return false;
  return true;
}
