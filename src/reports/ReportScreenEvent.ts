import type { Context } from '@ivy/android/content/Context';
import type { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import type { Transaction } from '@ivy/data/model/Transaction';
import type { ReportFilter } from './ReportFilter';

export type ReportScreenEvent =
  | ReportScreenEvent.OnFilter
  | ReportScreenEvent.OnExport
  | ReportScreenEvent.OnPayOrGet
  | ReportScreenEvent.SkipTransaction
  | ReportScreenEvent.SkipTransactions
  | ReportScreenEvent.OnUpcomingExpanded
  | ReportScreenEvent.OnOverdueExpanded
  | ReportScreenEvent.OnFilterOverlayVisible
  | ReportScreenEvent.OnTagSearch
  | ReportScreenEvent.OnTreatTransfersAsIncomeExpense
  | ReportScreenEvent.SkipTransactionsLegacy
  | ReportScreenEvent.SkipTransactionLegacy
  | ReportScreenEvent.OnPayOrGetLegacy;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace ReportScreenEvent {
  export interface OnFilter {
    readonly _tag: 'OnFilter';
    readonly filter: ReportFilter | null;
  }
  export function OnFilter(p: Omit<OnFilter, '_tag'>): OnFilter {
    return { _tag: 'OnFilter', ...p };
  }

  export interface OnExport {
    readonly _tag: 'OnExport';
    readonly context: Context;
  }
  export function OnExport(p: Omit<OnExport, '_tag'>): OnExport {
    return { _tag: 'OnExport', ...p };
  }

  export interface OnPayOrGet {
    readonly _tag: 'OnPayOrGet';
    readonly transaction: Transaction;
  }
  export function OnPayOrGet(p: Omit<OnPayOrGet, '_tag'>): OnPayOrGet {
    return { _tag: 'OnPayOrGet', ...p };
  }

  export interface SkipTransaction {
    readonly _tag: 'SkipTransaction';
    readonly transaction: Transaction;
  }
  export function SkipTransaction(p: Omit<SkipTransaction, '_tag'>): SkipTransaction {
    return { _tag: 'SkipTransaction', ...p };
  }

  export interface SkipTransactions {
    readonly _tag: 'SkipTransactions';
    readonly transactions: readonly Transaction[];
  }
  export function SkipTransactions(p: Omit<SkipTransactions, '_tag'>): SkipTransactions {
    return { _tag: 'SkipTransactions', ...p };
  }

  export interface OnUpcomingExpanded {
    readonly _tag: 'OnUpcomingExpanded';
    readonly upcomingExpanded: boolean;
  }
  export function OnUpcomingExpanded(p: Omit<OnUpcomingExpanded, '_tag'>): OnUpcomingExpanded {
    return { _tag: 'OnUpcomingExpanded', ...p };
  }

  export interface OnOverdueExpanded {
    readonly _tag: 'OnOverdueExpanded';
    readonly overdueExpanded: boolean;
  }
  export function OnOverdueExpanded(p: Omit<OnOverdueExpanded, '_tag'>): OnOverdueExpanded {
    return { _tag: 'OnOverdueExpanded', ...p };
  }

  export interface OnFilterOverlayVisible {
    readonly _tag: 'OnFilterOverlayVisible';
    readonly filterOverlayVisible: boolean;
  }
  export function OnFilterOverlayVisible(p: Omit<OnFilterOverlayVisible, '_tag'>): OnFilterOverlayVisible {
    return { _tag: 'OnFilterOverlayVisible', ...p };
  }

  export interface OnTagSearch {
    readonly _tag: 'OnTagSearch';
    readonly data: string;
  }
  export function OnTagSearch(p: Omit<OnTagSearch, '_tag'>): OnTagSearch {
    return { _tag: 'OnTagSearch', ...p };
  }

  export interface OnTreatTransfersAsIncomeExpense {
    readonly _tag: 'OnTreatTransfersAsIncomeExpense';
    readonly transfersAsIncomeExpense: boolean;
  }
  export function OnTreatTransfersAsIncomeExpense(
    p: Omit<OnTreatTransfersAsIncomeExpense, '_tag'>,
  ): OnTreatTransfersAsIncomeExpense {
    return { _tag: 'OnTreatTransfersAsIncomeExpense', ...p };
  }

  /** @deprecated Uses legacy Transaction */
  export interface SkipTransactionsLegacy {
    readonly _tag: 'SkipTransactionsLegacy';
    readonly transactions: readonly LegacyTransaction[];
  }
  /** @deprecated Uses legacy Transaction */
  export function SkipTransactionsLegacy(p: Omit<SkipTransactionsLegacy, '_tag'>): SkipTransactionsLegacy {
    return { _tag: 'SkipTransactionsLegacy', ...p };
  }

  /** @deprecated Uses legacy Transaction */
  export interface SkipTransactionLegacy {
    readonly _tag: 'SkipTransactionLegacy';
    readonly transaction: LegacyTransaction;
  }
  /** @deprecated Uses legacy Transaction */
  export function SkipTransactionLegacy(p: Omit<SkipTransactionLegacy, '_tag'>): SkipTransactionLegacy {
    return { _tag: 'SkipTransactionLegacy', ...p };
  }

  /** @deprecated Uses legacy Transaction */
  export interface OnPayOrGetLegacy {
    readonly _tag: 'OnPayOrGetLegacy';
    readonly transaction: LegacyTransaction;
  }
  /** @deprecated Uses legacy Transaction */
  export function OnPayOrGetLegacy(p: Omit<OnPayOrGetLegacy, '_tag'>): OnPayOrGetLegacy {
    return { _tag: 'OnPayOrGetLegacy', ...p };
  }
}
