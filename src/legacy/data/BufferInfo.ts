import type { BigDecimal } from '@ivy/java/math';

/** @Immutable */
export interface BufferInfo {
  readonly amount: BigDecimal;
  readonly bufferDiff: BigDecimal;
}

export function BufferInfo(p: BufferInfo): BufferInfo {
  return p;
}
