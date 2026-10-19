import type { ImportResult } from '@ivy/data/backup/ImportResult';
import type { ImmutableList } from '@ivy/kotlin/collections';

export interface CSVState {
  readonly uiState: UIState;
  readonly columns: CSVRow | null;
  readonly csv: ImmutableList<CSVRow> | null;
  readonly important: ImportantFields | null;
  readonly transfer: TransferFields | null;
  readonly optional: OptionalFields | null;
  readonly continueEnabled: boolean;
}

export function CSVState(p: CSVState): CSVState {
  return p;
}

export type UIState = UIState.Idle | UIState.Processing | UIState.Result;

export namespace UIState {
  export interface Idle {
    readonly _tag: 'Idle';
  }

  export const Idle: Idle = { _tag: 'Idle' };

  export interface Processing {
    readonly _tag: 'Processing';
    readonly percent: number;
  }

  export function Processing(p: Omit<Processing, '_tag'>): Processing {
    return { _tag: 'Processing', ...p };
  }

  export interface Result {
    readonly _tag: 'Result';
    readonly importResult: ImportResult;
  }

  export function Result(p: Omit<Result, '_tag'>): Result {
    return { _tag: 'Result', ...p };
  }
}

export interface ImportantFields {
  readonly amount: ColumnMapping<number>;
  readonly amountStatus: MappingStatus;
  readonly type: ColumnMapping<TrnTypeMetadata>;
  readonly typeStatus: MappingStatus;
  readonly date: ColumnMapping<DateMetadata>;
  readonly dateStatus: MappingStatus;
  readonly account: ColumnMapping<void>;
  readonly accountStatus: MappingStatus;
  readonly accountCurrency: ColumnMapping<void>;
  readonly accountCurrencyStatus: MappingStatus;
}

export function ImportantFields(p: ImportantFields): ImportantFields {
  return p;
}

export interface TrnTypeMetadata {
  readonly income: string;
  readonly expense: string;
  readonly transfer: string | null;
}

export function TrnTypeMetadata(p: TrnTypeMetadata): TrnTypeMetadata {
  return p;
}

export enum DateMetadata {
  MonthFirst = 'MonthFirst',
  DateFirst = 'DateFirst',
}

export interface TransferFields {
  readonly toAccount: ColumnMapping<void>;
  readonly toAccountStatus: MappingStatus;
  readonly toAccountCurrency: ColumnMapping<void>;
  readonly toAccountCurrencyStatus: MappingStatus;
  readonly toAmount: ColumnMapping<number>;
  readonly toAmountStatus: MappingStatus;
}

export function TransferFields(p: TransferFields): TransferFields {
  return p;
}

export interface OptionalFields {
  readonly category: ColumnMapping<void>;
  readonly categoryStatus: MappingStatus;
  readonly title: ColumnMapping<void>;
  readonly titleStatus: MappingStatus;
  readonly description: ColumnMapping<void>;
  readonly descriptionStatus: MappingStatus;
}

export function OptionalFields(p: OptionalFields): OptionalFields {
  return p;
}

export interface ColumnMapping<M> {
  readonly ivyColumn: string;
  readonly helpInfo: string;
  readonly name: string;
  readonly index: number;
  readonly metadata: M;
  readonly required: boolean;
}

export function ColumnMapping<M>(p: ColumnMapping<M>): ColumnMapping<M> {
  return p;
}

export interface MappingStatus {
  readonly sampleValues: readonly string[];
  readonly success: boolean;
}

export function MappingStatus(p: MappingStatus): MappingStatus {
  return p;
}

export interface CSVRow {
  readonly values: readonly string[];
}

export function CSVRow(p: CSVRow): CSVRow {
  return p;
}
