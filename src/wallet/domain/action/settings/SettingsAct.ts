import * as Context from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { Theme } from '@ivy/base/legacy/Theme';
import { SettingsDao } from '@ivy/data/db/dao/read/SettingsDao';
import type { SettingsEntity } from '@ivy/data/db/entity/SettingsEntity';
import { injectable } from '@ivy/di/Hilt';
import { FPAction } from '@ivy/frp/action/FPAction';
import { then } from '@ivy/frp/Composition';
import { Unit } from '@ivy/kotlin/Kotlin';
import type { Settings } from '@ivy/legacy/datamodel/Settings';
import { toLegacyDomain } from '@ivy/legacy/datamodel/temp/SettingsExt';

export class SettingsAct extends FPAction<void, Settings> {
  static readonly Tag = Context.Service<SettingsAct>('com.ivy.wallet.domain.action.settings.SettingsAct');
  static readonly layer: Layer.Layer<SettingsAct> = injectable(
    SettingsAct.Tag,
    () => [SettingsDao] as const,
    (settingsDao) => new SettingsAct(settingsDao),
  );

  constructor(
    private readonly settingsDao: SettingsDao,
  ) {
    super();
  }

  protected override compose(_input: void): () => Effect.Effect<Settings> {
    return then(
      () =>
        Effect.gen({ self: this }, function* () {
          return yield* this.io(() => this.settingsDao.findFirst());
        }),
      (it: SettingsEntity) => toLegacyDomain(it),
    );
  }

  getSettingsWithNextTheme(): Effect.Effect<Settings> {
    return Effect.gen({ self: this }, function* () {
      const currentSettings: Settings = yield* this.invoke(Unit);
      let newTheme: Theme;
      switch (currentSettings.theme) {
        case Theme.LIGHT:
          newTheme = Theme.DARK;
          break;
        case Theme.DARK:
          newTheme = Theme.AMOLED_DARK;
          break;
        case Theme.AMOLED_DARK:
          newTheme = Theme.AUTO;
          break;
        case Theme.AUTO:
          newTheme = Theme.LIGHT;
          break;
      }
      return { ...currentSettings, theme: newTheme };
    });
  }

  getSettings(): Effect.Effect<Settings> {
    return this.invoke(Unit);
  }
}
