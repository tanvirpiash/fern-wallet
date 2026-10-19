import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { WriteSettingsDao } from '@ivy/data/db/dao/write/WriteSettingsDao';
import { FPAction } from '@ivy/frp/action/FPAction';
import { type Settings, toEntity } from '@ivy/legacy/datamodel/Settings';

export class UpdateSettingsAct extends FPAction<Settings, Settings> {
  static readonly Tag = Context.Service<UpdateSettingsAct>('com.ivy.legacy.domain.action.settings.UpdateSettingsAct');
  static readonly layer: Layer.Layer<UpdateSettingsAct> = injectable(
    UpdateSettingsAct.Tag,
    () => [WriteSettingsDao] as const,
    (writeSettingsDao) => new UpdateSettingsAct(writeSettingsDao),
  );

  constructor(private readonly writeSettingsDao: WriteSettingsDao) {
    super();
  }

  protected override compose(input: Settings): () => Effect.Effect<Settings> {
    return () =>
      Effect.gen({ self: this }, function* () {
        yield* this.writeSettingsDao.save(toEntity(input));
        return input;
      });
  }
}
