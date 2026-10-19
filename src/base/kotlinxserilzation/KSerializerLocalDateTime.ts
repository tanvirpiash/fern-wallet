import type { LocalDateTime } from '@ivy/java/time';
import { Field, type FieldSpec } from '@ivy/kotlinx/serialization';
import { epochMilliToDateTime, toEpochMilli } from '../legacy/DateTimeUtil';

// TODO: Migrate to Instant
/**
 * @Keep object KSerializerLocalDateTime : KSerializer<LocalDateTime>
 *
 * NOTE(port): Kotlin uses this as an annotation, `@Serializable(with = KSerializerLocalDateTime::class)`. In TS
 * that annotation is the field spec `Field.localDateTime()` from `@ivy/kotlinx/serialization` (legacy UTC epoch
 * millis), exposed here as `KSerializerLocalDateTime.field()`. `deserialize`/`serialize` work on the JSON primitive.
 */
export const KSerializerLocalDateTime = {
  descriptor: { serialName: 'LocalDateTime', kind: 'LONG' } as const,

  deserialize(decoder: number): LocalDateTime {
    return epochMilliToDateTime(decoder);
  },

  serialize(value: LocalDateTime): number {
    return toEpochMilli(value);
  },

  field(): FieldSpec<LocalDateTime> {
    return Field.localDateTime();
  },
};
