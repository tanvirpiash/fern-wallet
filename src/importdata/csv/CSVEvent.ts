import type { OnboardingViewModel } from '@ivy/onboarding/viewmodel/OnboardingViewModel';
import type { DateMetadata, TrnTypeMetadata } from './CSVState';

export type CSVEvent =
  | CSVEvent.FilePicked
  | CSVEvent.MapAmount
  | CSVEvent.AmountMultiplier
  | CSVEvent.MapType
  | CSVEvent.TypeMetaChange
  | CSVEvent.MapDate
  | CSVEvent.DataMetaChange
  | CSVEvent.MapAccount
  | CSVEvent.MapAccountCurrency
  | CSVEvent.MapToAccount
  | CSVEvent.MapToAccountCurrency
  | CSVEvent.MapToAmount
  | CSVEvent.ToAmountMetaChange
  | CSVEvent.MapCategory
  | CSVEvent.MapTitle
  | CSVEvent.MapDescription
  | CSVEvent.Continue
  | CSVEvent.ResetState
  | CSVEvent.FinishImport;

export namespace CSVEvent {
  export interface FilePicked {
    readonly _tag: 'FilePicked';
    /** NOTE(port): `android.net.Uri` → its string form */
    readonly uri: string;
  }

  export function FilePicked(p: Omit<FilePicked, '_tag'>): FilePicked {
    return { _tag: 'FilePicked', ...p };
  }

  export interface MapAmount {
    readonly _tag: 'MapAmount';
    readonly index: number;
    readonly name: string;
  }

  export function MapAmount(p: Omit<MapAmount, '_tag'>): MapAmount {
    return { _tag: 'MapAmount', ...p };
  }

  export interface AmountMultiplier {
    readonly _tag: 'AmountMultiplier';
    readonly multiplier: number;
  }

  export function AmountMultiplier(p: Omit<AmountMultiplier, '_tag'>): AmountMultiplier {
    return { _tag: 'AmountMultiplier', ...p };
  }

  export interface MapType {
    readonly _tag: 'MapType';
    readonly index: number;
    readonly name: string;
  }

  export function MapType(p: Omit<MapType, '_tag'>): MapType {
    return { _tag: 'MapType', ...p };
  }

  export interface TypeMetaChange {
    readonly _tag: 'TypeMetaChange';
    readonly meta: TrnTypeMetadata;
  }

  export function TypeMetaChange(p: Omit<TypeMetaChange, '_tag'>): TypeMetaChange {
    return { _tag: 'TypeMetaChange', ...p };
  }

  export interface MapDate {
    readonly _tag: 'MapDate';
    readonly index: number;
    readonly name: string;
  }

  export function MapDate(p: Omit<MapDate, '_tag'>): MapDate {
    return { _tag: 'MapDate', ...p };
  }

  export interface DataMetaChange {
    readonly _tag: 'DataMetaChange';
    readonly meta: DateMetadata;
  }

  export function DataMetaChange(p: Omit<DataMetaChange, '_tag'>): DataMetaChange {
    return { _tag: 'DataMetaChange', ...p };
  }

  export interface MapAccount {
    readonly _tag: 'MapAccount';
    readonly index: number;
    readonly name: string;
  }

  export function MapAccount(p: Omit<MapAccount, '_tag'>): MapAccount {
    return { _tag: 'MapAccount', ...p };
  }

  export interface MapAccountCurrency {
    readonly _tag: 'MapAccountCurrency';
    readonly index: number;
    readonly name: string;
  }

  export function MapAccountCurrency(p: Omit<MapAccountCurrency, '_tag'>): MapAccountCurrency {
    return { _tag: 'MapAccountCurrency', ...p };
  }

  export interface MapToAccount {
    readonly _tag: 'MapToAccount';
    readonly index: number;
    readonly name: string;
  }

  export function MapToAccount(p: Omit<MapToAccount, '_tag'>): MapToAccount {
    return { _tag: 'MapToAccount', ...p };
  }

  export interface MapToAccountCurrency {
    readonly _tag: 'MapToAccountCurrency';
    readonly index: number;
    readonly name: string;
  }

  export function MapToAccountCurrency(p: Omit<MapToAccountCurrency, '_tag'>): MapToAccountCurrency {
    return { _tag: 'MapToAccountCurrency', ...p };
  }

  export interface MapToAmount {
    readonly _tag: 'MapToAmount';
    readonly index: number;
    readonly name: string;
  }

  export function MapToAmount(p: Omit<MapToAmount, '_tag'>): MapToAmount {
    return { _tag: 'MapToAmount', ...p };
  }

  export interface ToAmountMetaChange {
    readonly _tag: 'ToAmountMetaChange';
    readonly multiplier: number;
  }

  export function ToAmountMetaChange(p: Omit<ToAmountMetaChange, '_tag'>): ToAmountMetaChange {
    return { _tag: 'ToAmountMetaChange', ...p };
  }

  export interface MapCategory {
    readonly _tag: 'MapCategory';
    readonly index: number;
    readonly name: string;
  }

  export function MapCategory(p: Omit<MapCategory, '_tag'>): MapCategory {
    return { _tag: 'MapCategory', ...p };
  }

  export interface MapTitle {
    readonly _tag: 'MapTitle';
    readonly index: number;
    readonly name: string;
  }

  export function MapTitle(p: Omit<MapTitle, '_tag'>): MapTitle {
    return { _tag: 'MapTitle', ...p };
  }

  export interface MapDescription {
    readonly _tag: 'MapDescription';
    readonly index: number;
    readonly name: string;
  }

  export function MapDescription(p: Omit<MapDescription, '_tag'>): MapDescription {
    return { _tag: 'MapDescription', ...p };
  }

  export interface Continue {
    readonly _tag: 'Continue';
  }

  export const Continue: Continue = { _tag: 'Continue' };

  export interface ResetState {
    readonly _tag: 'ResetState';
  }

  export const ResetState: ResetState = { _tag: 'ResetState' };

  export interface FinishImport {
    readonly _tag: 'FinishImport';
    readonly launchedFromOnboarding: boolean;
    readonly onboardingViewModel: OnboardingViewModel;
  }

  export function FinishImport(p: Omit<FinishImport, '_tag'>): FinishImport {
    return { _tag: 'FinishImport', ...p };
  }
}
