/**
 * kotlinx.serialization equivalent: declare a `@Serializable` class's properties once with `Field`s and get
 *  - an Effect `Schema` used to decode JSON (validation, `ignoreUnknownKeys = true`, `isLenient = true`)
 *  - an encoder with kotlinx semantics (`encodeDefaults = false`: properties equal to their default are omitted);
 *    `encodeToString` prints the JSON text like kotlinx (Double/Float with Kotlin's `Double.toString()`: `1.0`,
 *    `1.0E21`; non-finite numbers are rejected like `allowSpecialFloatingPointValues = false`)
 *  - a `create(…)` that applies Kotlin constructor defaults
 * The same field specs drive Room column mapping (`@ivy/android/room`).
 *
 *   @Serializable data class AccountEntity(
 *     @SerialName("name") val name: String,
 *     @SerialName("currency") val currency: String? = null,
 *     @PrimaryKey @SerialName("id") @Serializable(with = KSerializerUUID::class) val id: UUID = UUID.randomUUID(),
 *   )
 *   ->
 *   export interface AccountEntity { readonly name: string; readonly currency: string | null; readonly id: UUID }
 *   export const AccountEntity = serializable<AccountEntity>({
 *     name: Field.string(),
 *     currency: Field.string().nullable().default(null),
 *     id: Field.uuid().default(() => UUID.randomUUID()),
 *   });
 *   AccountEntity.create({ name: 'Cash' })          // Kotlin constructor call with defaults
 *   AccountEntity.decode(json) / AccountEntity.encode(entity)
 */
import * as Effect from 'effect/Effect';
import * as Schema from 'effect/Schema';
import * as SchemaTransformation from 'effect/SchemaTransformation';
import type { Instant, LocalDateTime } from '@ivy/java/time';
import { Instant as JInstant, ZoneOffset } from '@ivy/java/time';
import { doubleToString } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import { UUID as KUUID } from '@ivy/kotlin/UUID';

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

// ---------------------------------------------------------------- conversions (Room type converters + KSerializers)

/** `RoomTypeConverters.saveDate` / `KSerializerLocalDateTime`: LocalDateTime <-> epoch millis at UTC */
export function localDateTimeToEpochMilli(v: LocalDateTime): number {
  return v.toInstant(ZoneOffset.UTC).toEpochMilli();
}

export function epochMilliToLocalDateTime(ms: number): LocalDateTime {
  return JInstant.ofEpochMilli(ms).atZone(ZoneOffset.UTC).toLocalDateTime();
}

/** spec value -> JSON primitive (kotlinx encoding) */
export function encodeValue(spec: FieldSpec<unknown> | KSerializer<unknown>, v: unknown): unknown {
  if (spec instanceof KSerializerImpl) return spec.encode(v);
  const s = spec as FieldSpec<unknown>;
  if (v === null || v === undefined) return null;
  switch (s.kind) {
    case 'instant':
      return (v as Instant).toEpochMilli();
    case 'localDateTime':
      return localDateTimeToEpochMilli(v as LocalDateTime);
    case 'list':
      return (v as unknown[]).map((e) => encodeValue(s.element!, e));
    case 'map':
      return mapValues(v as Record<string, unknown>, (e) => encodeValue(s.element!, e));
    case 'object':
      return (s.element as KSerializer<unknown>).encode(v);
    default:
      return v;
  }
}

// ---------------------------------------------------------------- Effect Schema for decoding

// `isLenient = true`: quoted numbers / booleans are accepted.
const LenientNumber = Schema.Union([Schema.Number, Schema.NumberFromString]);

const LenientBoolean = Schema.Union([
  Schema.Boolean,
  Schema.Literals(['true', 'false']).pipe(
    Schema.decodeTo(
      Schema.Boolean,
      SchemaTransformation.transform<boolean, 'true' | 'false'>({
        decode: (s) => s === 'true',
        encode: (b) => (b ? 'true' : 'false'),
      }),
    ),
  ),
]);

const LenientString = Schema.Union([
  Schema.String,
  Schema.Number.pipe(
    Schema.decodeTo(
      Schema.String,
      SchemaTransformation.transform<string, number>({ decode: (n) => String(n), encode: (s) => Number(s) }),
    ),
  ),
]);

function primitiveSchema(spec: FieldSpec<unknown> | KSerializer<unknown>): Schema.Top {
  if (spec instanceof KSerializerImpl) return spec.schema as unknown as Schema.Top;
  const s = spec as FieldSpec<unknown>;
  let base: Schema.Top;
  switch (s.kind) {
    case 'string':
      base = LenientString;
      break;
    case 'uuid':
      base = Schema.String;
      break;
    case 'double':
    case 'float':
    case 'int':
    case 'long':
    case 'instant':
    case 'localDateTime':
      base = LenientNumber;
      break;
    case 'boolean':
      base = LenientBoolean;
      break;
    case 'enum':
      base = Schema.Literals(s.enumValues as [string, ...string[]]);
      break;
    case 'list':
      base = Schema.Array(primitiveSchema(s.element!) as never) as unknown as Schema.Top;
      break;
    case 'map':
      base = Schema.Record(Schema.String, primitiveSchema(s.element!) as never) as unknown as Schema.Top;
      break;
    case 'object':
      base = (s.element as KSerializer<unknown>).schema as unknown as Schema.Top;
      break;
  }
  return s.isNullable ? (Schema.NullOr(base as never) as unknown as Schema.Top) : base;
}

/** raw decoded JSON value -> domain value (UUID normalization, Instant/LocalDateTime) */
function reviveValue(spec: FieldSpec<unknown> | KSerializer<unknown>, v: unknown): unknown {
  if (spec instanceof KSerializerImpl) return v == null ? v : spec.revive(v as Record<string, unknown>);
  const s = spec as FieldSpec<unknown>;
  if (v === null || v === undefined) return v;
  switch (s.kind) {
    case 'uuid':
      return KUUID.fromString(v as string);
    case 'instant':
      return JInstant.ofEpochMilli(v as number);
    case 'localDateTime':
      return epochMilliToLocalDateTime(v as number);
    case 'int':
    case 'long':
      return Math.trunc(v as number);
    case 'list':
      return (v as unknown[]).map((e) => reviveValue(s.element!, e));
    case 'map':
      return mapValues(v as Record<string, unknown>, (e) => reviveValue(s.element!, e));
    default:
      return v;
  }
}

function mapValues(v: Record<string, unknown>, f: (e: unknown) => unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, e] of Object.entries(v)) out[k] = f(e);
  return out;
}

// ---------------------------------------------------------------- JSON text (kotlinx `Json.encodeToString`)

/**
 * A Double/Float as kotlinx prints it: Kotlin's `Double.toString()` (`1.0`, `1.5E-4`). Non-finite values throw like
 * kotlinx's default `allowSpecialFloatingPointValues = false` (`JsonEncodingException`, a `SerializationException`).
 */
function printDouble(v: number): string {
  if (!Number.isFinite(v)) {
    throw new SerializationException(
      `Unexpected special floating-point value ${doubleToString(v)}. By default, non-finite floating point values are prohibited because they do not conform JSON specification. It is possible to deserialize them using 'JsonBuilder.allowSpecialFloatingPointValues = true'`,
    );
  }
  return doubleToString(v);
}

/** An `encodeValue` result -> JSON text, formatted by the spec's kind like kotlinx's JSON encoder. */
function printValue(spec: FieldSpec<unknown> | KSerializer<unknown>, v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (spec instanceof KSerializerImpl) return spec.printEncoded(v);
  const s = spec as FieldSpec<unknown>;
  switch (s.kind) {
    case 'double':
    case 'float':
      return printDouble(v as number);
    case 'list':
      return `[${(v as unknown[]).map((e) => printValue(s.element!, e)).join(',')}]`;
    case 'map':
      return `{${Object.entries(v as Record<string, unknown>)
        .map(([k, e]) => `${JSON.stringify(k)}:${printValue(s.element!, e)}`)
        .join(',')}}`;
    case 'object':
      return printValue(s.element as KSerializer<unknown>, v);
    default:
      // strings, uuids, enums, booleans; Int/Long (and Instant/LocalDateTime epoch millis) print as integers
      return JSON.stringify(v);
  }
}

// ---------------------------------------------------------------- KSerializer

export type FieldSpecs<T> = { readonly [K in keyof T]-?: FieldSpec<T[K]> };

/** Properties that have a Kotlin default (optional in `create`). */
type DefaultedKeys<T> = { [K in keyof T]: undefined extends T[K] ? K : never }[keyof T];

export class SerializationException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SerializationException';
  }
}

export class KSerializerImpl<T> {
  /** Effect Schema of the JSON shape (encoded side) */
  readonly schema: Schema.Top;

  /** NOTE(port): `schema` is only passed by serializers of non-object JSON (e.g. `ListSerializer`). */
  constructor(
    readonly fields: FieldSpecs<T>,
    schema?: Schema.Top,
  ) {
    if (schema !== undefined) {
      this.schema = schema;
      return;
    }
    const struct: Record<string, Schema.Top> = {};
    for (const key of Object.keys(fields) as (keyof T & string)[]) {
      const f = fields[key] as FieldSpec<unknown>;
      const name = f.serialName ?? key;
      const s = primitiveSchema(f);
      struct[name] = f.defaultValue || f.isNullable ? (Schema.optionalKey(s as never) as unknown as Schema.Top) : s;
    }
    this.schema = Schema.Struct(struct as never) as unknown as Schema.Top;
  }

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

  /** @internal decoded JSON object -> T */
  revive(json: Record<string, unknown>): T {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(this.fields) as (keyof T & string)[]) {
      const f = this.fields[key] as FieldSpec<unknown>;
      const name = f.serialName ?? key;
      const raw = json[name];
      if (raw === undefined) {
        if (f.defaultValue) out[key] = f.defaultValue.value();
        else if (f.isNullable) out[key] = null;
        else throw new SerializationException(`Field '${name}' is required, but it was missing`);
      } else if (raw === null && !f.isNullable) {
        // kotlinx with explicitNulls/coerceInputValues off would fail here
        if (f.defaultValue) out[key] = f.defaultValue.value();
        else throw new SerializationException(`Unexpected null for non-null field '${name}'`);
      } else out[key] = reviveValue(f, raw);
    }
    return out as T;
  }

  /** `json.decodeFromJsonElement` on an already-parsed value; throws `SerializationException`. */
  decode(json: unknown): T {
    let validated: unknown;
    try {
      validated = Schema.decodeUnknownSync(this.schema as never)(json);
    } catch (e) {
      throw new SerializationException(e instanceof Error ? e.message : String(e));
    }
    return this.revive(validated as Record<string, unknown>);
  }

  /** Effectful decode with a typed failure. */
  decodeEffect(json: unknown): Effect.Effect<T, SerializationException> {
    return Effect.try({
      try: () => this.decode(json),
      catch: (e) => (e instanceof SerializationException ? e : new SerializationException(String(e))),
    });
  }

  /** `json.decodeFromString<T>(string)` */
  decodeFromString(text: string): T {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      throw new SerializationException(e instanceof Error ? e.message : String(e));
    }
    return this.decode(parsed);
  }

  /** kotlinx encoding with `encodeDefaults = false` */
  encode(value: T): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(this.fields) as (keyof T & string)[]) {
      const f = this.fields[key] as FieldSpec<unknown>;
      const v = (value as Record<string, unknown>)[key];
      if (f.defaultValue) {
        const d = f.defaultValue.value();
        if (sameDefault(f, v, d)) continue;
      }
      out[f.serialName ?? key] = encodeValue(f, v);
    }
    return out;
  }

  /** `json.encodeToString(value)` — kotlinx's compact JSON text (see `printValue`). */
  encodeToString(value: T): string {
    return this.printEncoded(this.encode(value));
  }

  /** @internal `encode()` output -> JSON text: each property is printed by its field spec. */
  printEncoded(encoded: unknown): string {
    const specs = new Map<string, FieldSpec<unknown>>();
    for (const key of Object.keys(this.fields) as (keyof T & string)[]) {
      const f = this.fields[key] as FieldSpec<unknown>;
      specs.set(f.serialName ?? key, f);
    }
    const parts: string[] = [];
    for (const [name, v] of Object.entries(encoded as Record<string, unknown>)) {
      const spec = specs.get(name);
      parts.push(`${JSON.stringify(name)}:${spec != null ? printValue(spec, v) : JSON.stringify(v)}`);
    }
    return `{${parts.join(',')}}`;
  }
}

function sameDefault(f: FieldSpec<unknown>, v: unknown, d: unknown): boolean {
  // Non-constant defaults (e.g. UUID.randomUUID()) are never equal, so ids are always encoded — like kotlinx.
  if (f.kind === 'uuid') return v === d && v === null;
  if (Array.isArray(v) && Array.isArray(d)) return v.length === 0 && d.length === 0;
  if (f.kind === 'map')
    return Object.keys((v ?? {}) as object).length === 0 && Object.keys((d ?? {}) as object).length === 0;
  return Object.is(v, d);
}

export type KSerializer<T> = KSerializerImpl<T>;

/** Declare a `@Serializable` class. The returned object also carries `create()` (constructor with defaults). */
export function serializable<T>(fields: FieldSpecs<T>): KSerializerImpl<T> {
  return new KSerializerImpl<T>(fields);
}

// ---------------------------------------------------------------- kotlinx.serialization.builtins

/**
 * `ListSerializer(elementSerializer)` — a top-level JSON array, e.g.
 * `json.decodeFromString<List<ReleaseDto>>(text)` → `json.decodeFromString(ListSerializer(ReleaseDto), text)`.
 * Elements are `@Serializable` classes or primitive `Field`s (`ListSerializer(Field.string())`).
 *
 * NOTE(port): `encode` returns the JSON array (typed as the base class's object record).
 */
export function ListSerializer<E>(elementSerializer: FieldSpec<E> | KSerializer<E>): KSerializer<readonly E[]> {
  return new ListSerializerImpl<E>(elementSerializer as FieldSpec<unknown> | KSerializer<unknown>);
}

class ListSerializerImpl<E> extends KSerializerImpl<readonly E[]> {
  constructor(private readonly elementSerializer: FieldSpec<unknown> | KSerializer<unknown>) {
    super(
      {} as FieldSpecs<readonly E[]>,
      Schema.Array(primitiveSchema(elementSerializer) as never) as unknown as Schema.Top,
    );
  }

  override revive(json: Record<string, unknown>): readonly E[] {
    return (json as unknown as readonly unknown[]).map((e) => reviveValue(this.elementSerializer, e) as E);
  }

  override encode(value: readonly E[]): Record<string, unknown> {
    return value.map((e) => encodeValue(this.elementSerializer, e)) as unknown as Record<string, unknown>;
  }

  override printEncoded(encoded: unknown): string {
    return `[${(encoded as readonly unknown[]).map((e) => printValue(this.elementSerializer, e)).join(',')}]`;
  }
}

/** Convenience type for `create` params: required props + optional defaulted ones. */
export type CreateParams<T> = Omit<T, DefaultedKeys<T>> & Partial<T>;
