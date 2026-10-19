import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { UUID } from '@ivy/kotlin/UUID';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { ChoosePeriodModalData } from '@ivy/wallet/ui/theme/modal/ChoosePeriodModal';
import type { CategoryAmount } from './CategoryAmount';
import type { SelectedCategory } from './SelectedCategory';

// @Immutable
export interface PieChartStatisticState {
  readonly transactionType: TransactionType;
  readonly period: TimePeriod;
  readonly baseCurrency: string;
  readonly totalAmount: number;
  readonly categoryAmounts: ImmutableList<CategoryAmount>;
  readonly selectedCategory: SelectedCategory | null;
  readonly accountIdFilterList: ImmutableList<UUID>;
  readonly showCloseButtonOnly: boolean;
  readonly filterExcluded: boolean;
  readonly transactions: ImmutableList<Transaction>;
  readonly choosePeriodModal: ChoosePeriodModalData | null;
}

export function PieChartStatisticState(p: PieChartStatisticState): PieChartStatisticState {
  return p;
}
