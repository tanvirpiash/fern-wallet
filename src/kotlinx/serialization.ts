/**
 * What's left of the kotlinx.serialization port: the `@Serializable` / `@Entity` property declarations (`Field`s) of
 * the legacy Room entities — used by the Room port (`@ivy/android/room`) for column mapping — and `create(…)` (Kotlin
 * constructor defaults). The backup JSON, the only kotlinx JSON the app wrote, moved to `features/backup`
 * (`backupFormat.ts`), so the JSON encoder/decoder is gone.
 *
 *   @Serializable data class AccountEntity(
 *     @SerialName("name") val name: String,
 *     @SerialName("currency") val currency: String? = null,
 *     @PrimaryKey @SerialName("id") @Serializable(with = KSerializerUUID::class) val id: UUID = UUID.randomUUID(),
 *   )
 *   ->
 *   export interface AccountEntity { readonly name: string; readonly currency: string | null; readonly id: UUID }
 *   export const AccountEntity = entity<AccountEntity>('accounts', ['id'], {
 *     name: Field.string(),
 *     currency: Field.string().nullable().default(null),
 *     id: Field.uuid().default(() => UUID.randomUUID()),
 *   });
 *   AccountEntity.create({ name: 'Cash' })          // Kotlin constructor call with defaults
 */
import type { Instant, LocalDateTime } from '@ivy/java/time';
import { Instant as JInstant, ZoneOffset } from '@ivy/java/time';
import type { UUID } from '@ivy/kotlin/UUID';

// ---------------------------------------------------------------- field specs

export type FieldKind =
  | 'string'
  | 'double'
  | 'float'
  | 'int'
  | 'long'
  | 'boolean'
  | 'uuid'
  | 'instant'
  | 'localDateTime'
  | 'enum'
  | 'list'
  | 'map'
  | 'object';

export class FieldSpec<T> {
  constructor(
    readonly kind: FieldKind,
    readonly isNullable: boolean = false,
    readonly defaultValue: { value: () => T } | null = null,
    readonly serialName: string | null = null,
    /** for enums: allowed names */
    readonly enumValues: readonly string[] | null = null,
    /** for list/map/object element types */
    readonly element: FieldSpec<unknown> | KSerializer<unknown> | null = null,
  ) {}

  nullable(): FieldSpec<T | null> {
    return new FieldSpec<T | null>(
      this.kind,
      true,
      this.defaultValue as { value: () => T | null } | null,
      this.serialName,
      this.enumValues,
      this.element,
    );
  }

  /** Kotlin default value (`= x`). Pass a function for non-constant defaults like `UUID.randomUUID()`. */
  default(value: T | (() => T)): FieldSpec<T> {
    const v = typeof value === 'function' ? (value as () => T) : () => value;
    return new FieldSpec<T>(this.kind, this.isNullable, { value: v }, this.serialName, this.enumValues, this.element);
  }

  /** `@SerialName("x")` when it differs from the property name */
  named(serialName: string): FieldSpec<T> {
    return new FieldSpec<T>(this.kind, this.isNullable, this.defaultValue, serialName, this.enumValues, this.element);
  }
}

export const Field = {
  string: () => new FieldSpec<string>('string'),
  double: () => new FieldSpec<number>('double'),
  float: () => new FieldSpec<number>('float'),
  int: () => new FieldSpec<number>('int'),
  long: () => new FieldSpec<number>('long'),
  boolean: () => new FieldSpec<boolean>('boolean'),
  /** `@Serializable(with = KSerializerUUID::class)` — string */
  uuid: () => new FieldSpec<UUID>('uuid'),
  /** `@Serializable(with = KSerializerInstant::class)` — epoch millis Long */
  instant: () => new FieldSpec<Instant>('instant'),
  /** `@Serializable(with = KSerializerLocalDateTime::class)` — epoch millis Long (UTC, legacy) */
  localDateTime: () => new FieldSpec<LocalDateTime>('localDateTime'),
  /** Kotlin enum serialized by name */
  enumOf: <E extends string>(values: Record<string, E>) =>
    new FieldSpec<E>('enum', false, null, null, Object.values(values)),
  list: <E>(element: FieldSpec<E> | KSerializer<E>) =>
    new FieldSpec<E[]>('list', false, null, null, null, element as FieldSpec<unknown>),
  /** `Map<String, V>` (a JSON object) with values described by `valueSpec`, e.g. `Map<String, Double>` → `Field.map(Field.double())` */
  map: <V>(valueSpec: FieldSpec<V> | KSerializer<V>) =>
    new FieldSpec<Record<string, V>>('map', false, null, null, null, valueSpec as FieldSpec<unknown>),
  /** `Map<String, String>` / `HashMap<String, String>` (= `Field.map(Field.string())`) */
  stringMap: () => Field.map(Field.string()),
  /** nested `@Serializable` object */
  obj: <E>(serializer: KSerializer<E>) =>
    new FieldSpec<E>('object', false, null, null, null, serializer as KSerializer<unknown>),
};

// ---------------------------------------------------------------- conversions (Room type converters)

/** `RoomTypeConverters.saveDate` / `KSerializerLocalDateTime`: LocalDateTime <-> epoch millis at UTC */
export function localDateTimeToEpochMilli(v: LocalDateTime): number {
  return v.toInstant(ZoneOffset.UTC).toEpochMilli();
}

export function epochMilliToLocalDateTime(ms: number): LocalDateTime {
  return JInstant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDateTime();
}

// ---------------------------------------------------------------- KSerializer

export type FieldSpecs<T> = { readonly [K in keyof T]-?: FieldSpec<T[K]> };

/** Properties that have a Kotlin default (optional in `create`). */
type DefaultedKeys<T> = { [K in keyof T]: undefined extends T[K] ? K : never }[keyof T];

export class KSerializerImpl<T> {
  constructor(readonly fields: FieldSpecs<T>) {}

  /** Kotlin constructor call: missing properties take their defaults. */
  create(values: Partial<T>): T {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(this.fields) as (keyof T & string)[]) {
      const f = this.fields[key] as FieldSpec<unknown>;
      if (values[key] !== undefined) out[key] = values[key];
      else if (f.defaultValue) out[key] = f.defaultValue.value();
      else if (f.isNullable) out[key] = null;
      else throw new Error(`IllegalArgumentException: missing required property '${key}'`);
    }
    return out as T;
  }
}

export type KSerializer<T> = KSerializerImpl<T>;

/** Declare a `@Serializable` class. The returned object carries `create()` (constructor with defaults). */
export function serializable<T>(fields: FieldSpecs<T>): KSerializerImpl<T> {
  return new KSerializerImpl<T>(fields);
}

/** Convenience type for `create` params: required props + optional defaulted ones. */
export type CreateParams<T> = Omit<T, DefaultedKeys<T>> & Partial<T>;
