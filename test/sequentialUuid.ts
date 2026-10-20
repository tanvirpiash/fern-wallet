/**
 * A deterministic `expo-crypto` for tests: `randomUUID()` returns 00000000-0000-4000-8000-000000000001, …002, … —
 * `resetUuids()` starts over. The legacy `UUID.randomUUID()` goes through `expo-crypto` too, so old and new code get
 * the same ids in the same order.
 *
 *   vi.mock('expo-crypto', () => import('…/test/sequentialUuid'));
 */
let counter = 0;

export function resetUuids(): void {
  counter = 0;
}

export function randomUUID(): string {
  counter++;
  return `00000000-0000-4000-8000-${counter.toString(16).padStart(12, '0')}`;
}
