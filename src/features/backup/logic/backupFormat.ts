/**
 * The backup JSON (the Kotlin app's complete-data class), byte-compatible with the Kotlin app's kotlinx serialization
 * (`Json { ignoreUnknownKeys = true; isLenient = true }`, `encodeDefaults = false`):
 *
 * - writing: compact JSON, properties in declaration order, a property equal to its declared default is left out
 *   (null / 0.0 / false / an empty list …; ids — default `UUID.randomUUID()` — are always written), doubles printed
 *   like Kotlin's `Double.toString()` (`1.0`, `1.0E21`; NaN/Infinity are rejected), dates as epoch millis
 *   (`LocalDateTime` columns at UTC), enums by name, UUIDs as strings.
 * - reading: unknown keys are ignored; lenient primitives (`"1.5"` for a number, `"true"` for a boolean, a number for
 *   a string); a missing property takes its default (a missing id a new random UUID); a missing required property, a
 *   `null` for a non-null property, an unknown enum name, an invalid UUID or a value of the wrong type fail the whole
 *   backup (`BackupFormatError`). UUIDs are normalized like `java.util.UUID.fromString` (padded, lower case).
 *
 * The rows are the table modules' models (`src/features/<feature>/data`).
 */
import { Instant } from '@js-joda/core';
import * as Crypto from 'expo-crypto';
import { doubleToString } from '@fern/core/doubleToString';
import { epochMilliToLocalDateTime, localDateTimeToEpochMilli } from '@fern/core/time/dbTime';
import type { LocalDateTime } from '@js-joda/core';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { Budget } from '@fern/features/budgets/data/budgets';
import type { Category } from '@fern/features/categories/data/categories';
import { LoanRecordType, type LoanRecord } from '@fern/features/loans/data/loanRecords';
import { LoanType, type Loan } from '@fern/features/loans/data/loans';
import { IntervalType, type PlannedPaymentRule } from '@fern/features/planned/data/plannedPaymentRules';
import { Theme, type Settings } from '@fern/features/settings/data/settings';
import type { Tag, TagAssociation } from '@fern/features/tags/data/tags';
import { TransactionType, type Transaction } from '@fern/features/transactions/data/transactions';

/** The whole backup (the Kotlin app's complete-data class). */
export interface BackupData {
  readonly accounts: readonly Account[];
  readonly budgets: readonly Budget[];
  readonly categories: readonly Category[];
  readonly loanRecords: readonly LoanRecord[];
  readonly loans: readonly Loan[];
  readonly plannedPaymentRules: readonly PlannedPaymentRule[];
  readonly settings: readonly Settings[];
  readonly transactions: readonly Transaction[];
  /** a few app settings, as strings (`"true"`/`"false"`) */
  readonly sharedPrefs: Readonly<Record<string, string>>;
  readonly tags: readonly Tag[];
  readonly tagAssociations: readonly TagAssociation[];
}

/** The backup isn't valid JSON or doesn't match the format. */
export class BackupFormatError extends Error {
  override readonly name = 'BackupFormatError';
}

// ---------------------------------------------------------------- property declarations

type Kind = 'string' | 'double' | 'int' | 'long' | 'boolean' | 'uuid' | 'instant' | 'localDateTime' | 'enum';

/** `RANDOM_UUID`: the Kotlin default `UUID.randomUUID()` (never equal to a value, so always written). */
const RANDOM_UUID = Symbol('UUID.randomUUID()');

interface Property {
  /** model property */
  readonly key: string;
  /** JSON name (`@SerialName`) */
  readonly name: string;
  readonly kind: Kind;
  readonly nullable: boolean;
  /** the Kotlin default value; absent = required */
  readonly default?: unknown;
  readonly enumValues?: readonly string[];
}

type Options = Partial<Pick<Property, 'name' | 'nullable' | 'default' | 'enumValues'>>;

function prop(key: string, kind: Kind, options: Options = {}): Property {
  return { key, kind, name: options.name ?? key, nullable: options.nullable ?? false, ...options };
}

const nullableDefaultNull = { nullable: true, default: null } as const;
const notSynced = [prop('isSynced', 'boolean', { default: false }), prop('isDeleted', 'boolean', { default: false })];
const id = prop('id', 'uuid', { default: RANDOM_UUID });

const ACCOUNT: readonly Property[] = [
  prop('name', 'string'),
  prop('currency', 'string', nullableDefaultNull),
  prop('color', 'int'),
  prop('icon', 'string', nullableDefaultNull),
  prop('orderNum', 'double', { default: 0 }),
  prop('includeInBalance', 'boolean', { default: true }),
  ...notSynced,
  id,
];

const BUDGET: readonly Property[] = [
  prop('name', 'string'),
  prop('amount', 'double'),
  prop('categoryIdsSerialized', 'string', { nullable: true }),
  prop('accountIdsSerialized', 'string', { nullable: true }),
  ...notSynced,
  prop('orderId', 'double'),
  id,
];

const CATEGORY: readonly Property[] = [
  prop('name', 'string'),
  prop('color', 'int'),
  prop('icon', 'string', nullableDefaultNull),
  prop('orderNum', 'double', { default: 0 }),
  ...notSynced,
  id,
];

const LOAN_RECORD: readonly Property[] = [
  prop('loanId', 'uuid'),
  prop('amount', 'double'),
  prop('note', 'string', nullableDefaultNull),
  prop('dateTime', 'instant'),
  prop('interest', 'boolean', { default: false }),
  prop('accountId', 'uuid', nullableDefaultNull),
  prop('convertedAmount', 'double', nullableDefaultNull),
  prop('loanRecordType', 'enum', { enumValues: Object.values(LoanRecordType), default: LoanRecordType.DECREASE }),
  ...notSynced,
  id,
];

const LOAN: readonly Property[] = [
  prop('name', 'string'),
  prop('amount', 'double'),
  prop('type', 'enum', { enumValues: Object.values(LoanType) }),
  prop('color', 'int', { default: 0 }),
  prop('icon', 'string', nullableDefaultNull),
  prop('orderNum', 'double', { default: 0 }),
  prop('accountId', 'uuid', nullableDefaultNull),
  prop('note', 'string', nullableDefaultNull),
  ...notSynced,
  prop('dateTime', 'localDateTime', nullableDefaultNull),
  id,
];

const PLANNED_PAYMENT_RULE: readonly Property[] = [
  prop('startDate', 'instant', { nullable: true }),
  prop('intervalN', 'int', { nullable: true }),
  prop('intervalType', 'enum', { enumValues: Object.values(IntervalType), nullable: true }),
  prop('oneTime', 'boolean'),
  prop('type', 'enum', { enumValues: Object.values(TransactionType) }),
  prop('accountId', 'uuid'),
  prop('amount', 'double', { default: 0 }),
  prop('categoryId', 'uuid', nullableDefaultNull),
  prop('title', 'string', nullableDefaultNull),
  prop('description', 'string', nullableDefaultNull),
  ...notSynced,
  id,
];

const SETTINGS: readonly Property[] = [
  prop('theme', 'enum', { enumValues: Object.values(Theme) }),
  prop('currency', 'string'),
  prop('bufferAmount', 'double'),
  prop('name', 'string'),
  ...notSynced,
  id,
];

const TRANSACTION: readonly Property[] = [
  prop('accountId', 'uuid'),
  prop('type', 'enum', { enumValues: Object.values(TransactionType) }),
  prop('amount', 'double'),
  prop('toAccountId', 'uuid', nullableDefaultNull),
  prop('toAmount', 'double', nullableDefaultNull),
  prop('title', 'string', nullableDefaultNull),
  prop('description', 'string', nullableDefaultNull),
  prop('dateTime', 'instant', nullableDefaultNull),
  prop('categoryId', 'uuid', nullableDefaultNull),
  prop('dueDate', 'instant', nullableDefaultNull),
  prop('recurringRuleId', 'uuid', nullableDefaultNull),
  prop('paidForDateTime', 'instant', nullableDefaultNull),
  prop('attachmentUrl', 'string', nullableDefaultNull),
  prop('loanId', 'uuid', nullableDefaultNull),
  prop('loanRecordId', 'uuid', nullableDefaultNull),
  ...notSynced,
  id,
];

const TAG: readonly Property[] = [
  prop('id', 'uuid'),
  prop('name', 'string'),
  prop('description', 'string', { nullable: true }),
  prop('color', 'int'),
  prop('icon', 'string', { nullable: true }),
  prop('orderNum', 'double'),
  prop('dateTime', 'instant', { name: 'creationTime' }),
  prop('isDeleted', 'boolean'),
  prop('lastSyncedTime', 'instant', { name: 'lastSyncTime' }),
];

const TAG_ASSOCIATION: readonly Property[] = [
  prop('tagId', 'uuid'),
  prop('associatedId', 'uuid'),
  prop('lastSyncedTime', 'instant', { name: 'lastSyncTime' }),
  prop('isDeleted', 'boolean'),
];

/** The backup's lists, in declaration order (`sharedPrefs` sits between `transactions` and `tags`). */
const LISTS = [
  ['accounts', ACCOUNT],
  ['budgets', BUDGET],
  ['categories', CATEGORY],
  ['loanRecords', LOAN_RECORD],
  ['loans', LOAN],
  ['plannedPaymentRules', PLANNED_PAYMENT_RULE],
  ['settings', SETTINGS],
  ['transactions', TRANSACTION],
  ['sharedPrefs', null],
  ['tags', TAG],
  ['tagAssociations', TAG_ASSOCIATION],
] as const satisfies readonly (readonly [keyof BackupData, readonly Property[] | null])[];

// ---------------------------------------------------------------- writing

/** A double as kotlinx prints it; non-finite values fail like kotlinx's `allowSpecialFloatingPointValues = false`. */
function printDouble(value: number): string {
  if (!Number.isFinite(value)) {
    throw new BackupFormatError(
      `Unexpected special floating-point value ${doubleToString(value)}. By default, non-finite floating point values are prohibited because they do not conform JSON specification. It is possible to deserialize them using 'JsonBuilder.allowSpecialFloatingPointValues = true'`,
    );
  }
  return doubleToString(value);
}

function printValue(property: Property, value: unknown): string {
  if (value == null) return 'null';
  switch (property.kind) {
    case 'double':
      return printDouble(value as number);
    case 'instant':
      return JSON.stringify((value as Instant).toEpochMilli());
    case 'localDateTime':
      return JSON.stringify(localDateTimeToEpochMilli(value as LocalDateTime));
    default:
      // strings, UUIDs, enums, booleans; Int/Long print as integers
      return JSON.stringify(value);
  }
}

function printObject(properties: readonly Property[], row: object): string {
  const values = row as Record<string, unknown>;
  const parts: string[] = [];
  for (const property of properties) {
    const value = values[property.key];
    // encodeDefaults = false
    if ('default' in property && property.default !== RANDOM_UUID && Object.is(value, property.default)) continue;
    parts.push(`${JSON.stringify(property.name)}:${printValue(property, value)}`);
  }
  return `{${parts.join(',')}}`;
}

function printStringMap(map: Readonly<Record<string, string>>): string {
  return `{${Object.entries(map)
    .map(([key, value]) => `${JSON.stringify(key)}:${JSON.stringify(value)}`)
    .join(',')}}`;
}

/** The backup as kotlinx's compact JSON text. Throws `BackupFormatError` for a NaN/infinite double. */
export function encodeBackupJson(data: BackupData): string {
  const parts: string[] = [];
  for (const [name, properties] of LISTS) {
    if (properties == null) {
      if (Object.keys(data.sharedPrefs).length === 0) continue;
      parts.push(`${JSON.stringify(name)}:${printStringMap(data.sharedPrefs)}`);
    } else {
      const rows = data[name] as readonly object[];
      if (rows.length === 0) continue;
      parts.push(`${JSON.stringify(name)}:[${rows.map((row) => printObject(properties, row)).join(',')}]`);
    }
  }
  return `{${parts.join(',')}}`;
}

// ---------------------------------------------------------------- reading

function fail(message: string): never {
  throw new BackupFormatError(message);
}

const UUID_RE = /^[0-9a-fA-F]{1,8}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,4}-[0-9a-fA-F]{1,12}$/;

/** `java.util.UUID.fromString(text).toString()`: every group zero-padded, lower case. */
export function normalizeUuid(text: string): string {
  if (!UUID_RE.test(text)) fail(`Invalid UUID string: ${text}`);
  const widths = [8, 4, 4, 4, 12];
  return text
    .split('-')
    .map((part, i) => part.padStart(widths[i]!, '0'))
    .join('-')
    .toLowerCase();
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `isLenient`: a number may be given as a string (JS `Number(text)`, so `""` is 0 and `"abc"` NaN). */
function readNumber(value: unknown, name: string): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  return fail(`Expected a number for '${name}'`);
}

/** `isLenient`: a string may be given as a number. */
function readString(value: unknown, name: string): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  return fail(`Expected a string for '${name}'`);
}

function readValue(property: Property, value: unknown): unknown {
  const { name } = property;
  switch (property.kind) {
    case 'string':
      return readString(value, name);
    case 'uuid':
      return typeof value === 'string' ? normalizeUuid(value) : fail(`Expected a UUID string for '${name}'`);
    case 'double':
      return readNumber(value, name);
    case 'int':
    case 'long':
      return Math.trunc(readNumber(value, name));
    case 'instant':
      return Instant.ofEpochMilli(readNumber(value, name));
    case 'localDateTime':
      return epochMilliToLocalDateTime(readNumber(value, name));
    case 'boolean':
      if (typeof value === 'boolean') return value;
      if (value === 'true' || value === 'false') return value === 'true';
      return fail(`Expected a boolean for '${name}'`);
    case 'enum':
      return typeof value === 'string' && property.enumValues!.includes(value)
        ? value
        : fail(`Unknown value for '${name}': ${String(value)}`);
  }
}

function readObject<T>(properties: readonly Property[], json: unknown, list: string): T {
  if (!isObject(json)) fail(`Expected an object in '${list}'`);
  const out: Record<string, unknown> = {};
  for (const property of properties) {
    const value = json[property.name];
    if (value === undefined) {
      if ('default' in property) {
        out[property.key] = property.default === RANDOM_UUID ? Crypto.randomUUID().toLowerCase() : property.default;
      } else if (property.nullable) out[property.key] = null;
      else fail(`Field '${property.name}' is required, but it was missing`);
    } else if (value === null) {
      if (!property.nullable) fail(`Unexpected null for non-null field '${property.name}'`);
      out[property.key] = null;
    } else {
      out[property.key] = readValue(property, value);
    }
  }
  return out as T;
}

/** Parses a backup's JSON text. Throws `BackupFormatError` when it isn't a valid backup. */
export function decodeBackupJson(text: string): BackupData {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  }
  if (!isObject(json)) fail('Expected a JSON object');
  const out: Record<string, unknown> = {};
  for (const [name, properties] of LISTS) {
    const value = json[name];
    if (value === undefined) {
      out[name] = properties == null ? {} : [];
    } else if (properties == null) {
      if (!isObject(value)) fail(`Expected an object for '${name}'`);
      const map: Record<string, string> = {};
      for (const [key, it] of Object.entries(value)) map[key] = readString(it, `${name}.${key}`);
      out[name] = map;
    } else {
      if (!Array.isArray(value)) fail(`Expected a list for '${name}'`);
      out[name] = value.map((it) => readObject(properties, it, name));
    }
  }
  return out as unknown as BackupData;
}
