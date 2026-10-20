import * as Context from 'effect/Context';
import { onTablesChanged } from '@ivy/core/db/database';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { DataObserver, DeleteOperation, type DataWriteEvent } from '../DataObserver';
import type { Identifiable } from '../model/sync/Identifiable';
import type { UniqueId } from '../model/sync/UniqueId';

export class RepositoryMemoFactory {
  static readonly Tag = Context.Service<RepositoryMemoFactory>('com.ivy.data.repository.RepositoryMemoFactory');
  static readonly layer: Layer.Layer<RepositoryMemoFactory> = injectable(
    RepositoryMemoFactory.Tag,
    () => [DataObserver, DispatchersProvider] as const,
    (dataObserver, dispatchers) => new RepositoryMemoFactory(dataObserver, dispatchers),
  );

  constructor(
    private readonly dataObserver: DataObserver,
    private readonly dispatchers: DispatchersProvider,
  ) {}

  createMemo<T extends Identifiable<TID>, TID extends UniqueId>(
    table: string,
    getDataWriteSaveEvent: (items: readonly T[]) => DataWriteEvent,
    getDateWriteDeleteEvent: (operation: DeleteOperation<TID>) => DataWriteEvent,
  ): RepositoryMemo<T, TID> {
    return new RepositoryMemo<T, TID>(
      table,
      this.dataObserver,
      this.dispatchers,
      getDataWriteSaveEvent,
      getDateWriteDeleteEvent,
    );
  }
}

export class RepositoryMemo<T extends Identifiable<TID>, TID extends UniqueId> {
  /**
   * internal constructor
   * NOTE(port): iteration 9 — Expo-native code writes the tables directly (`src/features/<feature>/data`), so the memo also
   * forgets everything when its `table` changes (`onTablesChanged`); the next read goes to the database.
   */
  constructor(
    table: string,
    private readonly dataObserver: DataObserver,
    private readonly dispatchers: DispatchersProvider,
    private readonly getDataWriteSaveEvent: (items: readonly T[]) => DataWriteEvent,
    private readonly getDataWriteDeleteEvent: (operation: DeleteOperation<TID>) => DataWriteEvent,
  ) {
    const name = table.toLowerCase();
    onTablesChanged((tables) => {
      if (tables.has(name)) {
        this._memo.clear();
        this._findAllMemoized = false;
      }
    });
  }

  private readonly _memo = new Map<TID, T>();

  get items(): ReadonlyMap<TID, T> {
    return this._memo;
  }

  private _findAllMemoized = false;

  /** `var findAllMemoized = false; private set` */
  get findAllMemoized(): boolean {
    return this._findAllMemoized;
  }

  findAll(
    findAllOperation: () => Effect.Effect<readonly T[]>,
    sortMemo: (self: Iterable<T>) => T[],
  ): Effect.Effect<readonly T[]> {
    return Effect.gen({ self: this }, function* () {
      if (this._findAllMemoized) {
        return sortMemo(this._memo.values());
      } else {
        const it = yield* findAllOperation();
        this.memoize(it);
        this._findAllMemoized = true;
        return it;
      }
    });
  }

  findById(id: TID, findByIdOperation: (id: TID) => Effect.Effect<T | null>): Effect.Effect<T | null> {
    return Effect.gen({ self: this }, function* () {
      const memoized = this.items.get(id);
      if (memoized != null) return memoized;
      const it = yield* findByIdOperation(id);
      if (it != null) this.memoize(it);
      return it;
    });
  }

  findByIds(ids: readonly TID[], findByIdOperation: (id: TID) => Effect.Effect<T | null>): Effect.Effect<T[]> {
    return Effect.gen({ self: this }, function* () {
      const out: T[] = [];
      for (const id of ids) {
        const it = yield* this.findById(id, findByIdOperation);
        if (it != null) out.push(it);
      }
      return out;
    });
  }

  save(value: T, writeOperation: (value: T) => Effect.Effect<void>): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* writeOperation(value);
      this.memoize(value);
      yield* this.dataObserver.post(this.getDataWriteSaveEvent([value]));
    });
  }

  saveMany(values: readonly T[], writeOperation: (values: readonly T[]) => Effect.Effect<void>): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* writeOperation(values);
      this.memoize(values);
      yield* this.dataObserver.post(this.getDataWriteSaveEvent(values));
    });
  }

  deleteById(id: TID, deleteByIdOperation: (id: TID) => Effect.Effect<void>): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this._memo.delete(id);
      yield* deleteByIdOperation(id);
      yield* this.dataObserver.post(this.getDataWriteDeleteEvent(DeleteOperation.Just({ ids: [id] })));
    });
  }

  deleteAll(deleteAllOperation: () => Effect.Effect<void>): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      this._memo.clear();
      yield* deleteAllOperation();
      yield* this.dataObserver.post(this.getDataWriteDeleteEvent(DeleteOperation.All));
    });
  }

  private memoize(items: readonly T[] | T): void {
    if (Array.isArray(items)) {
      (items as readonly T[]).forEach((it) => this.memoize(it));
      return;
    }
    const item = items as T;
    this._memo.set(item.id, item);
  }
}
