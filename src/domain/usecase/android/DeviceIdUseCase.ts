import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { stringPreferencesKey } from '@ivy/androidx/datastore/preferences';
import { injectable } from '@ivy/di/Hilt';
import { UUID } from '@ivy/kotlin/UUID';
import { valueClass } from '@ivy/kotlin/ValueClass';
import { IvyDataStore } from '@ivy/data/datastore/Datastore';

export class DeviceIdUseCase {
  static readonly Tag = Context.Service<DeviceIdUseCase>('com.ivy.domain.usecase.android.DeviceIdUseCase');
  static readonly layer: Layer.Layer<DeviceIdUseCase> = injectable(
    DeviceIdUseCase.Tag,
    () => [IvyDataStore] as const,
    (dataStore) => new DeviceIdUseCase(dataStore),
  );

  constructor(private readonly dataStore: IvyDataStore) {}

  /**
   * Currently a dummy impl that uses a UUID stored in the data store.
   *
   * @return a unique identifier for the device without requiring permissions
   */
  getDeviceId(): Effect.Effect<DeviceId> {
    return Effect.gen({ self: this }, function* () {
      const currentId = (yield* this.dataStore.first()).get(DeviceIdUseCase.DEVICE_ID_KEY);
      if (currentId != null) return DeviceId(currentId);
      const newId = yield* this.generateNewDeviceId();
      yield* this.dataStore.edit((it) => {
        it.set(DeviceIdUseCase.DEVICE_ID_KEY, newId.value);
      });
      return newId;
    });
  }

  private generateNewDeviceId(): Effect.Effect<DeviceId> {
    return Effect.sync(() => DeviceId(UUID.randomUUID().toString()));
  }

  // companion object
  private static readonly DEVICE_ID_KEY = stringPreferencesKey('device_id');
}

export interface DeviceId {
  readonly value: string;
}

export const DeviceId = valueClass<DeviceId, string>('DeviceId', 'value');
