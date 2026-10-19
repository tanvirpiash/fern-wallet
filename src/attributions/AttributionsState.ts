import type { ImmutableList } from '@ivy/kotlin/collections';
import type { AttributionItem } from './AttributionItem';

export interface AttributionsState {
  readonly attributionItems: ImmutableList<AttributionItem>;
}

export function AttributionsState(p: AttributionsState): AttributionsState {
  return p;
}
