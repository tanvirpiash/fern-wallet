import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';

export class BaseCurrencyAct extends FPAction<void, string> {
  static readonly Tag = Context.Service<BaseCurrencyAct>('com.ivy.wallet.domain.action.settings.BaseCurrencyAct');
  static readonly layer: Layer.Layer<BaseCurrencyAct> = injectable(
    BaseCurrencyAct.Tag,
    () => [SettingsDao] as const,
    (settingsDao) => new BaseCurrencyAct(settingsDao),
  );

  constructor(
    private readonly settingsDao: SettingsDao,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<string> {
    return () =>
      Effect.gen({ self: this }, function* () {
        return yield* this.io(() => Effect.map(this.settingsDao.findFirst(), (it) => it.currency));
      });
  }
}
