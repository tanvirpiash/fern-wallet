import { BigDecimal } from '@ivy/java/math';

// @Immutable
export interface IncomeExpensePair {
  readonly income: BigDecimal;
  readonly expense: BigDecimal;
}

export function IncomeExpensePair(p: IncomeExpensePair): IncomeExpensePair {
  return p;
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace IncomeExpensePair {
  export function zero(): IncomeExpensePair {
    return IncomeExpensePair({ income: BigDecimal.ZERO, expense: BigDecimal.ZERO });
  }
}
