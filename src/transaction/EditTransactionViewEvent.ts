import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { Tag, TagId } from '@ivy/data/model/Tag';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import type { ImmutableList, ImmutableSet } from '@ivy/kotlin/collections';
import type { EditTransactionDisplayLoan } from '@ivy/legacy/data/EditTransactionDisplayLoan';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { CustomExchangeRateState } from '@ivy/wallet/domain/data/CustomExchangeRateState';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';

/** @Immutable */
export interface EditTransactionViewState {
  readonly transactionType: TransactionType;
  readonly initialTitle: string | null;
  readonly titleSuggestions: ImmutableSet<string>;
  readonly currency: string;
  readonly description: string | null;
  readonly dateTime: Instant | null;
  readonly dueDate: Instant | null;
  readonly accounts: ImmutableList<Account>;
  readonly categories: ImmutableList<Category>;
  readonly account: Account | null;
  readonly toAccount: Account | null;
  readonly category: Category | null;
  readonly amount: number;
  readonly hasChanges: boolean;
  readonly displayLoanHelper: EditTransactionDisplayLoan;
  readonly backgroundProcessingStarted: boolean;
  readonly customExchangeRateState: CustomExchangeRateState;
  readonly tags: ImmutableList<Tag>;
  readonly transactionAssociatedTags: ImmutableList<TagId>;
}

export function EditTransactionViewState(p: EditTransactionViewState): EditTransactionViewState {
  return p;
}

export type EditTransactionViewEvent =
  | EditTransactionViewEvent.OnAmountChanged
  | EditTransactionViewEvent.OnTitleChanged
  | EditTransactionViewEvent.OnDescriptionChanged
  | EditTransactionViewEvent.OnCategoryChanged
  | EditTransactionViewEvent.OnAccountChanged
  | EditTransactionViewEvent.OnToAccountChanged
  | EditTransactionViewEvent.OnDueDateChanged
  | EditTransactionViewEvent.OnChangeDate
  | EditTransactionViewEvent.OnChangeTime
  | EditTransactionViewEvent.OnSetTransactionType
  | EditTransactionViewEvent.OnPayPlannedPayment
  | EditTransactionViewEvent.Delete
  | EditTransactionViewEvent.Duplicate
  | EditTransactionViewEvent.CreateCategory
  | EditTransactionViewEvent.EditCategory
  | EditTransactionViewEvent.CreateAccount
  | EditTransactionViewEvent.Save
  | EditTransactionViewEvent.SetHasChanges
  | EditTransactionViewEvent.UpdateExchangeRate
  | EditTransactionViewEvent.TagEvent;

// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace EditTransactionViewEvent {
  export interface OnAmountChanged {
    readonly _tag: 'OnAmountChanged';
    readonly newAmount: number;
  }
  export function OnAmountChanged(p: Omit<OnAmountChanged, '_tag'>): OnAmountChanged {
    return { _tag: 'OnAmountChanged', ...p };
  }

  export interface OnTitleChanged {
    readonly _tag: 'OnTitleChanged';
    readonly newTitle: string | null;
  }
  export function OnTitleChanged(p: Omit<OnTitleChanged, '_tag'>): OnTitleChanged {
    return { _tag: 'OnTitleChanged', ...p };
  }

  export interface OnDescriptionChanged {
    readonly _tag: 'OnDescriptionChanged';
    readonly newDescription: string | null;
  }
  export function OnDescriptionChanged(p: Omit<OnDescriptionChanged, '_tag'>): OnDescriptionChanged {
    return { _tag: 'OnDescriptionChanged', ...p };
  }

  export interface OnCategoryChanged {
    readonly _tag: 'OnCategoryChanged';
    readonly newCategory: Category | null;
  }
  export function OnCategoryChanged(p: Omit<OnCategoryChanged, '_tag'>): OnCategoryChanged {
    return { _tag: 'OnCategoryChanged', ...p };
  }

  export interface OnAccountChanged {
    readonly _tag: 'OnAccountChanged';
    readonly newAccount: Account;
  }
  export function OnAccountChanged(p: Omit<OnAccountChanged, '_tag'>): OnAccountChanged {
    return { _tag: 'OnAccountChanged', ...p };
  }

  export interface OnToAccountChanged {
    readonly _tag: 'OnToAccountChanged';
    readonly newAccount: Account;
  }
  export function OnToAccountChanged(p: Omit<OnToAccountChanged, '_tag'>): OnToAccountChanged {
    return { _tag: 'OnToAccountChanged', ...p };
  }

  export interface OnDueDateChanged {
    readonly _tag: 'OnDueDateChanged';
    readonly newDueDate: LocalDateTime | null;
  }
  export function OnDueDateChanged(p: Omit<OnDueDateChanged, '_tag'>): OnDueDateChanged {
    return { _tag: 'OnDueDateChanged', ...p };
  }

  export interface OnChangeDate {
    readonly _tag: 'OnChangeDate';
  }
  export const OnChangeDate: OnChangeDate = { _tag: 'OnChangeDate' };

  export interface OnChangeTime {
    readonly _tag: 'OnChangeTime';
  }
  export const OnChangeTime: OnChangeTime = { _tag: 'OnChangeTime' };

  export interface OnSetTransactionType {
    readonly _tag: 'OnSetTransactionType';
    readonly newTransactionType: TransactionType;
  }
  export function OnSetTransactionType(p: Omit<OnSetTransactionType, '_tag'>): OnSetTransactionType {
    return { _tag: 'OnSetTransactionType', ...p };
  }

  export interface OnPayPlannedPayment {
    readonly _tag: 'OnPayPlannedPayment';
  }
  export const OnPayPlannedPayment: OnPayPlannedPayment = { _tag: 'OnPayPlannedPayment' };

  export interface Delete {
    readonly _tag: 'Delete';
  }
  export const Delete: Delete = { _tag: 'Delete' };

  export interface Duplicate {
    readonly _tag: 'Duplicate';
  }
  export const Duplicate: Duplicate = { _tag: 'Duplicate' };

  export interface CreateCategory {
    readonly _tag: 'CreateCategory';
    readonly data: CreateCategoryData;
  }
  export function CreateCategory(p: Omit<CreateCategory, '_tag'>): CreateCategory {
    return { _tag: 'CreateCategory', ...p };
  }

  export interface EditCategory {
    readonly _tag: 'EditCategory';
    readonly updatedCategory: Category;
  }
  export function EditCategory(p: Omit<EditCategory, '_tag'>): EditCategory {
    return { _tag: 'EditCategory', ...p };
  }

  export interface CreateAccount {
    readonly _tag: 'CreateAccount';
    readonly data: CreateAccountData;
  }
  export function CreateAccount(p: Omit<CreateAccount, '_tag'>): CreateAccount {
    return { _tag: 'CreateAccount', ...p };
  }

  export interface Save {
    readonly _tag: 'Save';
    readonly closeScreen: boolean;
  }
  export function Save(p: Omit<Save, '_tag'>): Save {
    return { _tag: 'Save', ...p };
  }

  export interface SetHasChanges {
    readonly _tag: 'SetHasChanges';
    readonly hasChangesValue: boolean;
  }
  export function SetHasChanges(p: Omit<SetHasChanges, '_tag'>): SetHasChanges {
    return { _tag: 'SetHasChanges', ...p };
  }

  export interface UpdateExchangeRate {
    readonly _tag: 'UpdateExchangeRate';
    readonly exRate: number | null;
  }
  export function UpdateExchangeRate(p: Omit<UpdateExchangeRate, '_tag'>): UpdateExchangeRate {
    return { _tag: 'UpdateExchangeRate', ...p };
  }

  /** sealed interface TagEvent : EditTransactionViewEvent */
  export type TagEvent =
    | TagEvent.SaveTag
    | TagEvent.OnTagSelect
    | TagEvent.OnTagDeSelect
    | TagEvent.OnTagDelete
    | TagEvent.OnTagSearch
    | TagEvent.OnTagEdit;

  // eslint-disable-next-line @typescript-eslint/no-namespace
  export namespace TagEvent {
    export interface SaveTag {
      readonly _tag: 'SaveTag';
      readonly name: string;
    }
    export function SaveTag(p: Omit<SaveTag, '_tag'>): SaveTag {
      return { _tag: 'SaveTag', ...p };
    }

    export interface OnTagSelect {
      readonly _tag: 'OnTagSelect';
      readonly selectedTag: Tag;
    }
    export function OnTagSelect(p: Omit<OnTagSelect, '_tag'>): OnTagSelect {
      return { _tag: 'OnTagSelect', ...p };
    }

    export interface OnTagDeSelect {
      readonly _tag: 'OnTagDeSelect';
      readonly selectedTag: Tag;
    }
    export function OnTagDeSelect(p: Omit<OnTagDeSelect, '_tag'>): OnTagDeSelect {
      return { _tag: 'OnTagDeSelect', ...p };
    }

    export interface OnTagDelete {
      readonly _tag: 'OnTagDelete';
      readonly selectedTag: Tag;
    }
    export function OnTagDelete(p: Omit<OnTagDelete, '_tag'>): OnTagDelete {
      return { _tag: 'OnTagDelete', ...p };
    }

    export interface OnTagSearch {
      readonly _tag: 'OnTagSearch';
      readonly query: string;
    }
    export function OnTagSearch(p: Omit<OnTagSearch, '_tag'>): OnTagSearch {
      return { _tag: 'OnTagSearch', ...p };
    }

    export interface OnTagEdit {
      readonly _tag: 'OnTagEdit';
      readonly oldTag: Tag;
      readonly newTag: Tag;
    }
    export function OnTagEdit(p: Omit<OnTagEdit, '_tag'>): OnTagEdit {
      return { _tag: 'OnTagEdit', ...p };
    }
  }

  /** NOTE(port): `event is EditTransactionViewEvent.TagEvent` */
  export function isTagEvent(event: EditTransactionViewEvent): event is TagEvent {
    switch (event._tag) {
      case 'SaveTag':
      case 'OnTagSelect':
      case 'OnTagDeSelect':
      case 'OnTagDelete':
      case 'OnTagSearch':
      case 'OnTagEdit':
        return true;
      default:
        return false;
    }
  }
}
