/**
 * Kotlin collection API equivalents that have no direct JS array method.
 * Prefer native array methods when they match exactly (`map`, `filter`, `some` for `any`, `every` for `all`,
 * `find` for `firstOrNull { }`, `reduce`, `flatMap`, `includes` for `contains`).
 *
 * kotlinx.collections.immutable: `ImmutableList<T>` -> `ImmutableList<T>` (readonly array),
 * `persistentListOf(a, b)` -> `persistentListOf(a, b)`, `.toImmutableList()` -> `toImmutableList(x)`.
 */

export type ImmutableList<T> = readonly T[];
export type ImmutableSet<T> = ReadonlySet<T>;
export type PersistentList<T> = readonly T[];

export function persistentListOf<T>(...items: T[]): ImmutableList<T> {
  return items;
}

export function persistentSetOf<T>(...items: T[]): ImmutableSet<T> {
  return new Set(items);
}

export function toImmutableList<T>(items: Iterable<T>): ImmutableList<T> {
  return Array.from(items);
}

export function toImmutableSet<T>(items: Iterable<T>): ImmutableSet<T> {
  return new Set(items);
}

export function listOf<T>(...items: T[]): T[] {
  return items;
}

export function emptyList<T>(): T[] {
  return [];
}

export function listOfNotNull<T>(...items: (T | null | undefined)[]): T[] {
  return items.filter((x): x is T => x != null);
}

export function sumOf<T>(items: Iterable<T>, selector: (it: T) => number): number {
  let sum = 0;
  for (const it of items) sum += selector(it);
  return sum;
}

export function sum(items: Iterable<number>): number {
  let s = 0;
  for (const it of items) s += it;
  return s;
}

export function firstOrNull<T>(items: readonly T[], predicate?: (it: T) => boolean): T | null {
  if (!predicate) return items.length > 0 ? items[0] : null;
  for (const it of items) if (predicate(it)) return it;
  return null;
}

/** Kotlin `first()` — throws NoSuchElementException */
export function first<T>(items: readonly T[], predicate?: (it: T) => boolean): T {
  const r = predicate ? items.find(predicate) : items[0];
  if (r === undefined && (predicate ? !items.some(predicate) : items.length === 0)) {
    throw new Error(
      predicate
        ? 'NoSuchElementException: Collection contains no element matching the predicate.'
        : 'NoSuchElementException: List is empty.',
    );
  }
  return r as T;
}

export function lastOrNull<T>(items: readonly T[], predicate?: (it: T) => boolean): T | null {
  for (let i = items.length - 1; i >= 0; i--) if (!predicate || predicate(items[i])) return items[i];
  return null;
}

export function last<T>(items: readonly T[], predicate?: (it: T) => boolean): T {
  for (let i = items.length - 1; i >= 0; i--) if (!predicate || predicate(items[i])) return items[i];
  throw new Error('NoSuchElementException: List is empty.');
}

export function getOrNull<T>(items: readonly T[], index: number): T | null {
  return index >= 0 && index < items.length ? items[index] : null;
}

export function singleOrNull<T>(items: readonly T[], predicate?: (it: T) => boolean): T | null {
  const matches = predicate ? items.filter(predicate) : items;
  return matches.length === 1 ? matches[0] : null;
}

export function mapNotNull<T, R>(items: Iterable<T>, transform: (it: T, index: number) => R | null | undefined): R[] {
  const out: R[] = [];
  let i = 0;
  for (const it of items) {
    const r = transform(it, i++);
    if (r != null) out.push(r);
  }
  return out;
}

export function filterNotNull<T>(items: Iterable<T | null | undefined>): T[] {
  const out: T[] = [];
  for (const it of items) if (it != null) out.push(it);
  return out;
}

/** Kotlin `groupBy` — preserves insertion order like LinkedHashMap. */
export function groupBy<T, K>(items: Iterable<T>, keySelector: (it: T) => K): Map<K, T[]>;
export function groupBy<T, K, V>(
  items: Iterable<T>,
  keySelector: (it: T) => K,
  valueTransform: (it: T) => V,
): Map<K, V[]>;
export function groupBy<T, K, V>(
  items: Iterable<T>,
  keySelector: (it: T) => K,
  valueTransform?: (it: T) => V,
): Map<K, (T | V)[]> {
  const map = new Map<K, (T | V)[]>();
  for (const it of items) {
    const k = keySelector(it);
    let list = map.get(k);
    if (!list) {
      list = [];
      map.set(k, list);
    }
    list.push(valueTransform ? valueTransform(it) : it);
  }
  return map;
}

export function associateBy<T, K>(items: Iterable<T>, keySelector: (it: T) => K): Map<K, T> {
  const map = new Map<K, T>();
  for (const it of items) map.set(keySelector(it), it);
  return map;
}

export function associateWith<K, V>(items: Iterable<K>, valueSelector: (it: K) => V): Map<K, V> {
  const map = new Map<K, V>();
  for (const it of items) map.set(it, valueSelector(it));
  return map;
}

export function associate<T, K, V>(items: Iterable<T>, transform: (it: T) => readonly [K, V]): Map<K, V> {
  const map = new Map<K, V>();
  for (const it of items) {
    const [k, v] = transform(it);
    map.set(k, v);
  }
  return map;
}

export function mapValues<K, V, R>(map: ReadonlyMap<K, V>, transform: (entry: { key: K; value: V }) => R): Map<K, R> {
  const out = new Map<K, R>();
  for (const [key, value] of map) out.set(key, transform({ key, value }));
  return out;
}

export function distinct<T>(items: Iterable<T>): T[] {
  return Array.from(new Set(items));
}

export function distinctBy<T, K>(items: Iterable<T>, selector: (it: T) => K): T[] {
  const seen = new Set<K>();
  const out: T[] = [];
  for (const it of items) {
    const k = selector(it);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(it);
    }
  }
  return out;
}

type Comparable = number | string | boolean | { compareTo(other: unknown): number } | null | undefined;

export function compareValues(a: Comparable, b: Comparable): number {
  if (a === b) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (typeof a === 'object' && 'compareTo' in a) return a.compareTo(b);
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  return (a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0;
}

/** Kotlin `sortedBy` — stable, nulls first. */
export function sortedBy<T>(items: Iterable<T>, selector: (it: T) => Comparable): T[] {
  return Array.from(items).sort((a, b) => compareValues(selector(a), selector(b)));
}

export function sortedByDescending<T>(items: Iterable<T>, selector: (it: T) => Comparable): T[] {
  return Array.from(items).sort((a, b) => compareValues(selector(b), selector(a)));
}

export function sorted<T extends Comparable>(items: Iterable<T>): T[] {
  return Array.from(items).sort(compareValues);
}

export function sortedDescending<T extends Comparable>(items: Iterable<T>): T[] {
  return Array.from(items).sort((a, b) => compareValues(b, a));
}

/** Kotlin `compareBy({ a }, { b })` comparator */
export function compareBy<T>(...selectors: ((it: T) => Comparable)[]): (a: T, b: T) => number {
  return (a, b) => {
    for (const s of selectors) {
      const c = compareValues(s(a), s(b));
      if (c !== 0) return c;
    }
    return 0;
  };
}

export function maxByOrNull<T>(items: Iterable<T>, selector: (it: T) => Comparable): T | null {
  let best: T | null = null;
  let bestKey: Comparable = null;
  let firstItem = true;
  for (const it of items) {
    const k = selector(it);
    if (firstItem || compareValues(k, bestKey) > 0) {
      best = it;
      bestKey = k;
      firstItem = false;
    }
  }
  return best;
}

export function minByOrNull<T>(items: Iterable<T>, selector: (it: T) => Comparable): T | null {
  let best: T | null = null;
  let bestKey: Comparable = null;
  let firstItem = true;
  for (const it of items) {
    const k = selector(it);
    if (firstItem || compareValues(k, bestKey) < 0) {
      best = it;
      bestKey = k;
      firstItem = false;
    }
  }
  return best;
}

export function maxOfOrNull<T>(items: Iterable<T>, selector: (it: T) => number): number | null {
  let r: number | null = null;
  for (const it of items) {
    const v = selector(it);
    if (r == null || v > r) r = v;
  }
  return r;
}

export function minOfOrNull<T>(items: Iterable<T>, selector: (it: T) => number): number | null {
  let r: number | null = null;
  for (const it of items) {
    const v = selector(it);
    if (r == null || v < r) r = v;
  }
  return r;
}

export function maxOrNull(items: Iterable<number>): number | null {
  let r: number | null = null;
  for (const v of items) if (r == null || v > r) r = v;
  return r;
}

export function minOrNull(items: Iterable<number>): number | null {
  let r: number | null = null;
  for (const v of items) if (r == null || v < r) r = v;
  return r;
}

export function partition<T>(items: Iterable<T>, predicate: (it: T) => boolean): [T[], T[]] {
  const a: T[] = [];
  const b: T[] = [];
  for (const it of items) (predicate(it) ? a : b).push(it);
  return [a, b];
}

export function chunked<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function zip<A, B>(a: readonly A[], b: readonly B[]): [A, B][] {
  const n = Math.min(a.length, b.length);
  const out: [A, B][] = [];
  for (let i = 0; i < n; i++) out.push([a[i], b[i]]);
  return out;
}

export function take<T>(items: readonly T[], n: number): T[] {
  return items.slice(0, Math.max(0, n));
}

export function takeLast<T>(items: readonly T[], n: number): T[] {
  return n <= 0 ? [] : items.slice(-n);
}

export function drop<T>(items: readonly T[], n: number): T[] {
  return items.slice(n);
}

export function dropLast<T>(items: readonly T[], n: number): T[] {
  return items.slice(0, Math.max(0, items.length - n));
}

export function count<T>(items: Iterable<T>, predicate: (it: T) => boolean): number {
  let c = 0;
  for (const it of items) if (predicate(it)) c++;
  return c;
}

export function none<T>(items: readonly T[], predicate?: (it: T) => boolean): boolean {
  return predicate ? !items.some(predicate) : items.length === 0;
}

export function indexOfFirst<T>(items: readonly T[], predicate: (it: T) => boolean): number {
  return items.findIndex(predicate);
}

/** Kotlin `List.indices` */
export function indices(items: readonly unknown[]): number[] {
  return items.map((_, i) => i);
}

/** Kotlin `a until b` / `a..b` ranges */
export function until(from: number, toExclusive: number): number[] {
  const out: number[] = [];
  for (let i = from; i < toExclusive; i++) out.push(i);
  return out;
}

export function rangeTo(from: number, toInclusive: number): number[] {
  const out: number[] = [];
  for (let i = from; i <= toInclusive; i++) out.push(i);
  return out;
}

/** Kotlin `MutableList.move` style helpers used by reorder UIs */
export function swap<T>(items: T[], i: number, j: number): void {
  const t = items[i];
  items[i] = items[j];
  items[j] = t;
}

/** Kotlin `Map.getOrDefault` / `getOrElse` */
export function getOrDefault<K, V>(map: ReadonlyMap<K, V>, key: K, defaultValue: V): V {
  return map.has(key) ? (map.get(key) as V) : defaultValue;
}

export function getOrPut<K, V>(map: Map<K, V>, key: K, defaultValue: () => V): V {
  if (map.has(key)) return map.get(key) as V;
  const v = defaultValue();
  map.set(key, v);
  return v;
}

/** Kotlin `Iterable.joinToString` */
export function joinToString<T>(
  items: Iterable<T>,
  separator = ', ',
  transform?: (it: T) => string,
  prefix = '',
  postfix = '',
): string {
  return prefix + Array.from(items, (it) => (transform ? transform(it) : String(it))).join(separator) + postfix;
}

/** Kotlin `Iterable.windowed(size, step, partialWindows)` */
export function windowed<T>(items: readonly T[], size: number, step = 1, partialWindows = false): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += step) {
    const w = items.slice(i, i + size);
    if (w.length < size && !partialWindows) break;
    out.push(w);
  }
  return out;
}

/** Kotlin `flatten` */
export function flatten<T>(items: Iterable<Iterable<T>>): T[] {
  const out: T[] = [];
  for (const it of items) for (const x of it) out.push(x);
  return out;
}

/** Kotlin `toSortedMap()` style stable entries array */
export function entriesOf<K, V>(map: ReadonlyMap<K, V>): { key: K; value: V }[] {
  return Array.from(map, ([key, value]) => ({ key, value }));
}
