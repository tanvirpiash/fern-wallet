import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { Transaction as DataTransaction } from '@ivy/data/model/Transaction';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { IncomeExpensePair } from '@ivy/wallet/domain/pure/data/IncomeExpensePair';

/**
 * @deprecated Uses legacy Transaction
 * @Immutable
 */
export interface LegacyDueSection {
  readonly trns: ImmutableList<Transaction>;
  readonly expanded: boolean;
  readonly stats: IncomeExpensePair;
}

/** @deprecated Uses legacy Transaction */
export function LegacyDueSection(p: LegacyDueSection): LegacyDueSection {
  return p;
}

/**
 * @deprecated Legacy data model
 * @Immutable
 */
export interface DueSection {
  readonly trns: ImmutableList<DataTransaction>;
  readonly expanded: boolean;
  readonly stats: IncomeExpensePair;
}

/** @deprecated Legacy data model */
export function DueSection(p: DueSection): DueSection {
  return p;
}
