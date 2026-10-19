import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { TagId } from '@ivy/data/model/Tag';
import { UUID } from '@ivy/kotlin/UUID';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { Account } from '@ivy/legacy/datamodel/Account';

export interface ReportFilter {
  readonly id: UUID;
  readonly trnTypes: readonly TransactionType[];
  readonly period: TimePeriod | null;
  readonly accounts: readonly Account[];
  readonly categories: readonly Category[];
  readonly currency: string;
  readonly minAmount: number | null;
  readonly maxAmount: number | null;
  readonly includeKeywords: readonly string[];
  readonly excludeKeywords: readonly string[];
  readonly includedTags: readonly TagId[];
  readonly excludedTags: readonly TagId[];
}

export function ReportFilter(p: Omit<ReportFilter, 'id'> & { id?: UUID }): ReportFilter {
  return { id: UUID.randomUUID(), ...p };
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ReportFilter {
  export function emptyFilter(baseCurrency: string): ReportFilter {
    return ReportFilter({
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
    });
  }
}

export function validate(self: ReportFilter): boolean {
  if (self.trnTypes.length === 0) return false;

  if (self.period == null) return false;

  if (self.accounts.length === 0) return false;

  if (self.categories.length === 0) return false;

  if (self.minAmount != null && self.maxAmount != null) {
    if (self.minAmount > self.maxAmount) return false;
    if (self.maxAmount < self.minAmount) return false;
  }

  return true;
}
