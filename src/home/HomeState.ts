import type { Theme } from '@ivy/base/legacy/Theme';
import type { TransactionHistoryItem } from '@ivy/base/legacy/TransactionHistoryItem';
import type { BigDecimal } from '@ivy/java/math';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { AppBaseData } from '@ivy/legacy/data/AppBaseData';
import type { BufferInfo } from '@ivy/legacy/data/BufferInfo';
import type { LegacyDueSection } from '@ivy/legacy/data/DueSection';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { IncomeExpensePair } from '@ivy/wallet/domain/pure/data/IncomeExpensePair';
import type { CustomerJourneyCardModel } from './customerjourney/CustomerJourneyCardModel';

/** @Immutable */
export interface HomeState {
  readonly theme: Theme;
  readonly name: string;

  readonly period: TimePeriod;
  readonly baseData: AppBaseData;

  readonly history: ImmutableList<TransactionHistoryItem>;
  readonly stats: IncomeExpensePair;

  readonly balance: BigDecimal;

  readonly buffer: BufferInfo;

  readonly upcoming: LegacyDueSection;
  readonly overdue: LegacyDueSection;

  readonly customerJourneyCards: ImmutableList<CustomerJourneyCardModel>;
  readonly hideBalance: boolean;
  readonly hideIncome: boolean;
  readonly expanded: boolean;
  readonly shouldShowAccountSpecificColorInTransactions: boolean;
}

export function HomeState(p: HomeState): HomeState {
  return p;
}
