import { UUID } from '@ivy/kotlin/UUID';
import { Field, type FieldSpec } from '@ivy/kotlinx/serialization';

/**
 * @Keep object KSerializerUUID : KSerializer<UUID>
 *
 * NOTE(port): Kotlin uses this as an annotation, `@Serializable(with = KSerializerUUID::class)`. In TS that
 * annotation is the field spec `Field.uuid()` from `@ivy/kotlinx/serialization` (UUID string), exposed here as
 * `KSerializerUUID.field()`. `deserialize`/`serialize` work on the decoded JSON primitive.
 */
export const KSerializerUUID = {
  descriptor: { serialName: 'UUID', kind: 'STRING' } as const,

  deserialize(decoder: string): UUID {
    return UUID.fromString(decoder);
  },

  serialize(value: UUID): string {
    return value.toString();
  },

  field(): FieldSpec<UUID> {
    return Field.uuid();
  },
};
