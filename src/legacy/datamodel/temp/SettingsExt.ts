import type { SettingsEntity } from '@ivy/data/db/entity/SettingsEntity';
import { toBigDecimal } from '@ivy/java/math';
import { Settings } from '@ivy/legacy/datamodel/Settings';

export function toLegacyDomain(self: SettingsEntity): Settings {
  return Settings({
    theme: self.theme,
    baseCurrency: self.currency,
    bufferAmount: toBigDecimal(self.bufferAmount),
    name: self.name,
    id: self.id,
  });
}
