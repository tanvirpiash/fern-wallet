import { entity } from '@ivy/android/room/Room';
import { Field } from '@ivy/kotlinx/serialization';
import { UUID } from '@ivy/kotlin/UUID';
import { Theme } from '@ivy/base/legacy/Theme';

/**
 * @deprecated Legacy concept - migrate to DataStore and get rid of it.
 * @Keep @Serializable @Entity(tableName = "settings")
 */
export interface SettingsEntity {
  readonly theme: Theme;
  readonly currency: string;
  readonly bufferAmount: number;
  readonly name: string;

  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isSynced: boolean;
  /** @deprecated Obsolete field used for cloud sync. Can't be deleted because of backwards compatibility */
  readonly isDeleted: boolean;

  /** @PrimaryKey */
  readonly id: UUID;
}

export const SettingsEntity = entity<SettingsEntity>('settings', ['id'], {
  theme: Field.enumOf(Theme),
  currency: Field.string(),
  bufferAmount: Field.double(),
  name: Field.string(),
  isSynced: Field.boolean().default(false),
  isDeleted: Field.boolean().default(false),
  id: Field.uuid().default(() => UUID.randomUUID()),
});
