import type { Category } from '@ivy/data/model/Category';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';

export type OnboardingEvent =
  | OnboardingEvent.LoginOfflineAccount
  | OnboardingEvent.StartImport
  | OnboardingEvent.ImportSkip
  | OnboardingEvent.ImportFinished
  | OnboardingEvent.StartFresh
  | OnboardingEvent.SetBaseCurrency
  | OnboardingEvent.EditAccount
  | OnboardingEvent.CreateAccount
  | OnboardingEvent.OnAddAccountsDone
  | OnboardingEvent.OnAddAccountsSkip
  | OnboardingEvent.EditCategory
  | OnboardingEvent.CreateCategory
  | OnboardingEvent.OnAddCategoriesDone
  | OnboardingEvent.OnAddCategoriesSkip;

export namespace OnboardingEvent {
  export interface LoginOfflineAccount {
    readonly _tag: 'LoginOfflineAccount';
  }
  export const LoginOfflineAccount: LoginOfflineAccount = { _tag: 'LoginOfflineAccount' };

  export interface StartImport {
    readonly _tag: 'StartImport';
  }
  export const StartImport: StartImport = { _tag: 'StartImport' };

  export interface ImportSkip {
    readonly _tag: 'ImportSkip';
  }
  export const ImportSkip: ImportSkip = { _tag: 'ImportSkip' };

  export interface ImportFinished {
    readonly _tag: 'ImportFinished';
    readonly success: boolean;
  }
  export function ImportFinished(p: Omit<ImportFinished, '_tag'>): ImportFinished {
    return { _tag: 'ImportFinished', ...p };
  }

  export interface StartFresh {
    readonly _tag: 'StartFresh';
  }
  export const StartFresh: StartFresh = { _tag: 'StartFresh' };

  export interface SetBaseCurrency {
    readonly _tag: 'SetBaseCurrency';
    readonly baseCurrency: IvyCurrency;
  }
  export function SetBaseCurrency(p: Omit<SetBaseCurrency, '_tag'>): SetBaseCurrency {
    return { _tag: 'SetBaseCurrency', ...p };
  }

  export interface EditAccount {
    readonly _tag: 'EditAccount';
    readonly account: Account;
    readonly newBalance: number;
  }
  export function EditAccount(p: Omit<EditAccount, '_tag'>): EditAccount {
    return { _tag: 'EditAccount', ...p };
  }

  export interface CreateAccount {
    readonly _tag: 'CreateAccount';
    readonly data: CreateAccountData;
  }
  export function CreateAccount(p: Omit<CreateAccount, '_tag'>): CreateAccount {
    return { _tag: 'CreateAccount', ...p };
  }

  export interface OnAddAccountsDone {
    readonly _tag: 'OnAddAccountsDone';
  }
  export const OnAddAccountsDone: OnAddAccountsDone = { _tag: 'OnAddAccountsDone' };

  export interface OnAddAccountsSkip {
    readonly _tag: 'OnAddAccountsSkip';
  }
  export const OnAddAccountsSkip: OnAddAccountsSkip = { _tag: 'OnAddAccountsSkip' };

  export interface EditCategory {
    readonly _tag: 'EditCategory';
    readonly updatedCategory: Category;
  }
  export function EditCategory(p: Omit<EditCategory, '_tag'>): EditCategory {
    return { _tag: 'EditCategory', ...p };
  }

  export interface CreateCategory {
    readonly _tag: 'CreateCategory';
    readonly data: CreateCategoryData;
  }
  export function CreateCategory(p: Omit<CreateCategory, '_tag'>): CreateCategory {
    return { _tag: 'CreateCategory', ...p };
  }

  export interface OnAddCategoriesDone {
    readonly _tag: 'OnAddCategoriesDone';
  }
  export const OnAddCategoriesDone: OnAddCategoriesDone = { _tag: 'OnAddCategoriesDone' };

  export interface OnAddCategoriesSkip {
    readonly _tag: 'OnAddCategoriesSkip';
  }
  export const OnAddCategoriesSkip: OnAddCategoriesSkip = { _tag: 'OnAddCategoriesSkip' };
}
