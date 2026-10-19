import type { Transaction } from '@ivy/base/legacy/Transaction';
import type { TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import type { CustomerJourneyCardModel } from './customerjourney/CustomerJourneyCardModel';

export type HomeEvent =
  | HomeEvent.SetUpcomingExpanded
  | HomeEvent.SetOverdueExpanded
  | HomeEvent.BalanceClick
  | HomeEvent.HiddenBalanceClick
  | HomeEvent.HiddenIncomeClick
  | HomeEvent.SetExpanded
  | HomeEvent.SwitchTheme
  | HomeEvent.SetBuffer
  | HomeEvent.SetCurrency
  | HomeEvent.SetPeriod
  | HomeEvent.PayOrGetPlanned
  | HomeEvent.SkipPlanned
  | HomeEvent.SkipAllPlanned
  | HomeEvent.DismissCustomerJourneyCard
  | HomeEvent.SelectNextMonth
  | HomeEvent.SelectPreviousMonth;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace HomeEvent {
  export interface SetUpcomingExpanded {
    readonly _tag: 'SetUpcomingExpanded';
    readonly expanded: boolean;
  }
  export function SetUpcomingExpanded(p: Omit<SetUpcomingExpanded, '_tag'>): SetUpcomingExpanded {
    return { _tag: 'SetUpcomingExpanded', ...p };
  }

  export interface SetOverdueExpanded {
    readonly _tag: 'SetOverdueExpanded';
    readonly expanded: boolean;
  }
  export function SetOverdueExpanded(p: Omit<SetOverdueExpanded, '_tag'>): SetOverdueExpanded {
    return { _tag: 'SetOverdueExpanded', ...p };
  }

  export interface BalanceClick {
    readonly _tag: 'BalanceClick';
  }
  export const BalanceClick: BalanceClick = { _tag: 'BalanceClick' };

  export interface HiddenBalanceClick {
    readonly _tag: 'HiddenBalanceClick';
  }
  export const HiddenBalanceClick: HiddenBalanceClick = { _tag: 'HiddenBalanceClick' };

  export interface HiddenIncomeClick {
    readonly _tag: 'HiddenIncomeClick';
  }
  export const HiddenIncomeClick: HiddenIncomeClick = { _tag: 'HiddenIncomeClick' };

  export interface SetExpanded {
    readonly _tag: 'SetExpanded';
    readonly expanded: boolean;
  }
  export function SetExpanded(p: Omit<SetExpanded, '_tag'>): SetExpanded {
    return { _tag: 'SetExpanded', ...p };
  }

  export interface SwitchTheme {
    readonly _tag: 'SwitchTheme';
  }
  export const SwitchTheme: SwitchTheme = { _tag: 'SwitchTheme' };

  export interface SetBuffer {
    readonly _tag: 'SetBuffer';
    readonly buffer: number;
  }
  export function SetBuffer(p: Omit<SetBuffer, '_tag'>): SetBuffer {
    return { _tag: 'SetBuffer', ...p };
  }

  export interface SetCurrency {
    readonly _tag: 'SetCurrency';
    readonly currency: string;
  }
  export function SetCurrency(p: Omit<SetCurrency, '_tag'>): SetCurrency {
    return { _tag: 'SetCurrency', ...p };
  }

  export interface SetPeriod {
    readonly _tag: 'SetPeriod';
    readonly period: TimePeriod;
  }
  export function SetPeriod(p: Omit<SetPeriod, '_tag'>): SetPeriod {
    return { _tag: 'SetPeriod', ...p };
  }

  export interface PayOrGetPlanned {
    readonly _tag: 'PayOrGetPlanned';
    readonly transaction: Transaction;
  }
  export function PayOrGetPlanned(p: Omit<PayOrGetPlanned, '_tag'>): PayOrGetPlanned {
    return { _tag: 'PayOrGetPlanned', ...p };
  }

  export interface SkipPlanned {
    readonly _tag: 'SkipPlanned';
    readonly transaction: Transaction;
  }
  export function SkipPlanned(p: Omit<SkipPlanned, '_tag'>): SkipPlanned {
    return { _tag: 'SkipPlanned', ...p };
  }

  export interface SkipAllPlanned {
    readonly _tag: 'SkipAllPlanned';
    readonly transactions: readonly Transaction[];
  }
  export function SkipAllPlanned(p: Omit<SkipAllPlanned, '_tag'>): SkipAllPlanned {
    return { _tag: 'SkipAllPlanned', ...p };
  }

  export interface DismissCustomerJourneyCard {
    readonly _tag: 'DismissCustomerJourneyCard';
    readonly card: CustomerJourneyCardModel;
  }
  export function DismissCustomerJourneyCard(p: Omit<DismissCustomerJourneyCard, '_tag'>): DismissCustomerJourneyCard {
    return { _tag: 'DismissCustomerJourneyCard', ...p };
  }

  export interface SelectNextMonth {
    readonly _tag: 'SelectNextMonth';
  }
  export const SelectNextMonth: SelectNextMonth = { _tag: 'SelectNextMonth' };

  export interface SelectPreviousMonth {
    readonly _tag: 'SelectPreviousMonth';
  }
  export const SelectPreviousMonth: SelectPreviousMonth = { _tag: 'SelectPreviousMonth' };
}
