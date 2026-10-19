import { BigDecimal } from '@ivy/java/math';

export interface IncomeExpenseTransferPair {
  readonly income: BigDecimal;
  readonly expense: BigDecimal;
  readonly transferIncome: BigDecimal;
  readonly transferExpense: BigDecimal;
}

export function IncomeExpenseTransferPair(p: IncomeExpenseTransferPair): IncomeExpenseTransferPair {
  return p;
}

// companion object
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace IncomeExpenseTransferPair {
  export function zero(): IncomeExpenseTransferPair {
    return IncomeExpenseTransferPair({
      income: BigDecimal.ZERO,
      expense: BigDecimal.ZERO,
      transferIncome: BigDecimal.ZERO,
      transferExpense: BigDecimal.ZERO,
    });
  }
}
