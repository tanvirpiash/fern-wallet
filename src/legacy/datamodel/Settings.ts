import type { Theme } from '@ivy/base/legacy/Theme';
import { SettingsEntity } from '@ivy/data/db/entity/SettingsEntity';
import type { BigDecimal } from '@ivy/java/math';
import { UUID } from '@ivy/kotlin/UUID';

/**
 * @deprecated Legacy data model. Will be deleted
 * @Immutable
 */
export interface Settings {
  readonly theme: Theme;
  readonly baseCurrency: string;
  readonly bufferAmount: BigDecimal;
  readonly name: string;

  readonly id: UUID;
}

/** @deprecated Legacy data model. Will be deleted */
export function Settings(p: Omit<Settings, 'id'> & { id?: UUID }): Settings {
  return {
    ...p,
    id: p.id ?? UUID.randomUUID(),
  };
}

export function toEntity(self: Settings): SettingsEntity {
  return SettingsEntity.create({
    theme: self.theme,
    currency: self.baseCurrency,
    bufferAmount: self.bufferAmount.toDouble(),
    name: self.name,
    id: self.id,
  });
}
