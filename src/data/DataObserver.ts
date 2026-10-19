import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import * as PubSub from 'effect/PubSub';
import * as Stream from 'effect/Stream';
import { injectable } from '@ivy/di/Hilt';
import type { Account, AccountId } from './model/Account';
import type { Category, CategoryId } from './model/Category';
import type { Tag, TagId } from './model/Tag';
import type { UniqueId } from './model/sync/UniqueId';

/** @Singleton */
export class DataObserver {
  static readonly Tag = Context.Service<DataObserver>('com.ivy.data.DataObserver');
  static readonly layer: Layer.Layer<DataObserver> = injectable(
    DataObserver.Tag,
    () => [] as const,
    () => new DataObserver(),
  );

  /** `MutableSharedFlow<DataWriteEvent>()` */
  private readonly _writeEvents: PubSub.PubSub<DataWriteEvent> = Effect.runSync(PubSub.unbounded<DataWriteEvent>());
  readonly writeEvents: Stream.Stream<DataWriteEvent> = Stream.fromPubSub(this._writeEvents);

  post(event: DataWriteEvent): Effect.Effect<void> {
    return Effect.asVoid(PubSub.publish(this._writeEvents, event));
  }
}

/** sealed interface DataWriteEvent */
export type DataWriteEvent =
  | DataWriteEvent.AllDataChange
  | DataWriteEvent.SaveAccounts
  | DataWriteEvent.DeleteAccounts
  | DataWriteEvent.SaveCategories
  | DataWriteEvent.DeleteCategories
  | DataWriteEvent.SaveTags
  | DataWriteEvent.DeleteTags;

export namespace DataWriteEvent {
  /** data object AllDataChange : AccountChange, CategoryChange */
  export interface AllDataChange {
    readonly _tag: 'AllDataChange';
  }
  export const AllDataChange: AllDataChange = { _tag: 'AllDataChange' };

  /** sealed interface AccountChange : DataWriteEvent */
  export type AccountChange = AllDataChange | SaveAccounts | DeleteAccounts;

  export interface SaveAccounts {
    readonly _tag: 'SaveAccounts';
    readonly accounts: readonly Account[];
  }
  export function SaveAccounts(p: Omit<SaveAccounts, '_tag'>): SaveAccounts {
    return { _tag: 'SaveAccounts', ...p };
  }

  export interface DeleteAccounts {
    readonly _tag: 'DeleteAccounts';
    readonly operation: DeleteOperation<AccountId>;
  }
  export function DeleteAccounts(p: Omit<DeleteAccounts, '_tag'>): DeleteAccounts {
    return { _tag: 'DeleteAccounts', ...p };
  }

  /** sealed interface CategoryChange : DataWriteEvent */
  export type CategoryChange = AllDataChange | SaveCategories | DeleteCategories;

  export interface SaveCategories {
    readonly _tag: 'SaveCategories';
    readonly categories: readonly Category[];
  }
  export function SaveCategories(p: Omit<SaveCategories, '_tag'>): SaveCategories {
    return { _tag: 'SaveCategories', ...p };
  }

  export interface DeleteCategories {
    readonly _tag: 'DeleteCategories';
    readonly operation: DeleteOperation<CategoryId>;
  }
  export function DeleteCategories(p: Omit<DeleteCategories, '_tag'>): DeleteCategories {
    return { _tag: 'DeleteCategories', ...p };
  }

  /** sealed interface TagChange : DataWriteEvent */
  export type TagChange = SaveTags | DeleteTags;

  export interface SaveTags {
    readonly _tag: 'SaveTags';
    readonly tags: readonly Tag[];
  }
  export function SaveTags(p: Omit<SaveTags, '_tag'>): SaveTags {
    return { _tag: 'SaveTags', ...p };
  }

  export interface DeleteTags {
    readonly _tag: 'DeleteTags';
    readonly operation: DeleteOperation<TagId>;
  }
  export function DeleteTags(p: Omit<DeleteTags, '_tag'>): DeleteTags {
    return { _tag: 'DeleteTags', ...p };
  }

  // NOTE(port): `event is DataWriteEvent.AccountChange` etc. (sealed sub-interfaces) as type guards.
  export function isAccountChange(e: DataWriteEvent): e is AccountChange {
    return e._tag === 'AllDataChange' || e._tag === 'SaveAccounts' || e._tag === 'DeleteAccounts';
  }

  export function isCategoryChange(e: DataWriteEvent): e is CategoryChange {
    return e._tag === 'AllDataChange' || e._tag === 'SaveCategories' || e._tag === 'DeleteCategories';
  }

  export function isTagChange(e: DataWriteEvent): e is TagChange {
    return e._tag === 'SaveTags' || e._tag === 'DeleteTags';
  }
}

/** sealed interface DeleteOperation<out Id : UniqueId> */
export type DeleteOperation<Id extends UniqueId> = DeleteOperation.All | DeleteOperation.Just<Id>;

export namespace DeleteOperation {
  /** data object All : DeleteOperation<Nothing> */
  export interface All {
    readonly _tag: 'All';
  }
  export const All: All = { _tag: 'All' };

  export interface Just<Id extends UniqueId> {
    readonly _tag: 'Just';
    readonly ids: readonly Id[];
  }
  export function Just<Id extends UniqueId>(p: Omit<Just<Id>, '_tag'>): Just<Id> {
    return { _tag: 'Just', ...p };
  }
}
