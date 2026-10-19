/**
 * Kotlin `==` on data classes / lists / maps is structural -> Effect `Equal.equals` (structural in v4 for
 * plain objects, arrays, Maps, Sets, Dates).
 *
 *   a == b                (data classes)  -> kEquals(a, b)
 *   list.contains(x)      (data classes)  -> kContains(list, x)
 *   list.indexOf(x)                       -> kIndexOf(list, x)
 *   list.distinct()                       -> kDistinct(list)
 *   list - x                              -> kMinus(list, x)
 * Primitives / strings / enum values can keep `===`.
 */
import * as Equal from 'effect/Equal';

export function kEquals(a: unknown, b: unknown): boolean {
  return Equal.equals(a, b);
}

export function kContains<T>(items: readonly T[], x: T): boolean {
  return items.some((it) => Equal.equals(it, x));
}

export function kIndexOf<T>(items: readonly T[], x: T): number {
  return items.findIndex((it) => Equal.equals(it, x));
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
