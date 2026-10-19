/** @Immutable @Keep @Serializable */
export enum LoanRecordType {
  INCREASE = 'INCREASE',
  DECREASE = 'DECREASE',
}

export function processByType<T>(self: LoanRecordType, decreaseAction: () => T, increaseAction: () => T): T {
  switch (self) {
    case LoanRecordType.DECREASE:
      return decreaseAction();
    case LoanRecordType.INCREASE:
      return increaseAction();
  }
}
