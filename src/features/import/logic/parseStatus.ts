/**
 * How well a mapped column parses over the sample rows (Kotlin `ParseStatus.kt`): the parsed sample values (as Kotlin
 * prints them) and whether any parsed.
 */
import { doubleToString } from '@ivy/kotlin/Kotlin';
import { mapNotNull } from '@ivy/kotlin/collections';
import type { ColumnMapping, CsvRow, MappingStatus } from './columnMapping';

export const SAMPLE_SIZE = 20;

export function parseStatus<T, M>(
  self: readonly CsvRow[],
  mapping: ColumnMapping<M>,
  parse: (value: string, metadata: M) => T | null,
): MappingStatus {
  return tryStatus(() => {
    const parsed = mapNotNull(self, (it) => parse(valueAt(it.values, mapping.index), mapping.metadata));

    return {
      sampleValues: parsed.map((it) => kToString(it)),
      success: parsed.length > 0,
    };
  });
}

function tryStatus(block: () => MappingStatus): MappingStatus {
  try {
    return block();
  } catch {
    return { sampleValues: [], success: false };
  }
}

/** NOTE(port): Kotlin `values[index]` throws `IndexOutOfBoundsException` (e.g. unmapped index -1). */
function valueAt(values: readonly string[], index: number): string {
  if (index < 0 || index >= values.length) throw new Error(`IndexOutOfBoundsException: Index ${index} out of bounds`);
  return values[index];
}

/** NOTE(port): Kotlin `Any.toString()` — Doubles print as `1.0`, enums by name, java.time types by ISO text. */
function kToString(value: unknown): string {
  return typeof value === 'number' ? doubleToString(value) : String(value);
}
