import type { UUID } from '@ivy/kotlin/UUID';

/**
 * @Immutable
 * @deprecated Use Tag Data Model
 */
export interface LegacyTag {
  readonly id: UUID;
  readonly name: string;
}

/** @deprecated Use Tag Data Model */
export function LegacyTag(p: LegacyTag): LegacyTag {
  return p;
}
