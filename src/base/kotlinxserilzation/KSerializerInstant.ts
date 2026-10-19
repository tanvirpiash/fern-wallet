import { Instant } from '@ivy/java/time';
import { Field, type FieldSpec } from '@ivy/kotlinx/serialization';

/**
 * @Keep object KSerializerInstant : KSerializer<Instant>
 *
 * NOTE(port): Kotlin uses this as an annotation, `@Serializable(with = KSerializerInstant::class)`. In TS that
 * annotation is the field spec `Field.instant()` from `@ivy/kotlinx/serialization` (epoch millis Long), exposed
 * here as `KSerializerInstant.field()`. `deserialize`/`serialize` work on the decoded JSON primitive.
 */
export const KSerializerInstant = {
  descriptor: { serialName: 'Instant', kind: 'LONG' } as const,

  deserialize(decoder: number): Instant {
    return Instant.ofEpochMilli(decoder);
  },

  serialize(value: Instant): number {
    return value.toEpochMilli();
  },

  field(): FieldSpec<Instant> {
    return Field.instant();
  },
};
