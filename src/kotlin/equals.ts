/**
 * Kotlin `==` on data classes / lists / maps is structural -> `kEquals` (plain objects, arrays, Maps, Sets and Dates
 * are compared by content; other objects by their `equals(other)` method when they have one, else by reference).
 *
 *   a == b                (data classes)  -> kEquals(a, b)
 *   list.contains(x)      (data classes)  -> kContains(list, x)
 *   list.indexOf(x)                       -> kIndexOf(list, x)
 *   list.distinct()                       -> kDistinct(list)
 *   list - x                              -> kMinus(list, x)
 * Primitives / strings / enum values can keep `===`.
 */
export function kEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return Number.isNaN(a) && Number.isNaN(b);
  if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((it, i) => kEquals(it, b[i]));
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map && b instanceof Map) || a.size !== b.size) return false;
    for (const [k, v] of a) if (!b.has(k) || !kEquals(v, b.get(k))) return false;
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set && b instanceof Set) || a.size !== b.size) return false;
    for (const it of a) if (!b.has(it) && ![...b].some((other) => kEquals(it, other))) return false;
    return true;
  }
  const equalsMethod = (a as { equals?: unknown }).equals;
  if (typeof equalsMethod === 'function') return Boolean((equalsMethod as (o: unknown) => unknown).call(a, b));
  if (!isPlainObject(a) || !isPlainObject(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => Object.hasOwn(b, k) && kEquals(a[k], b[k]));
}

function isPlainObject(x: object): x is Record<string, unknown> {
  const proto = Object.getPrototypeOf(x) as unknown;
  return proto === Object.prototype || proto === null;
}

export function kContains<T>(items: readonly T[], x: T): boolean {
  return items.some((it) => kEquals(it, x));
}

export function kIndexOf<T>(items: readonly T[], x: T): number {
  return items.findIndex((it) => kEquals(it, x));
}

export function kDistinct<T>(items: readonly T[]): T[] {
  const out: T[] = [];
  for (const it of items) if (!kContains(out, it)) out.push(it);
  return out;
}

export function kMinus<T>(items: readonly T[], x: T): T[] {
  const i = kIndexOf(items, x);
  return i < 0 ? items.slice() : [...items.slice(0, i), ...items.slice(i + 1)];
}
