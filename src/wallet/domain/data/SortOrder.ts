export class SortOrder {
  static readonly DEFAULT = new SortOrder('DEFAULT', 0, 0, 'Default');
  static readonly BALANCE_AMOUNT = new SortOrder('BALANCE_AMOUNT', 1, 1, 'Balance Amount');
  static readonly EXPENSES = new SortOrder('EXPENSES', 2, 2, 'Expenses');
  static readonly ALPHABETICAL = new SortOrder('ALPHABETICAL', 3, 3, 'Alphabetical');

  private constructor(
    readonly name: string,
    readonly ordinal: number,
    readonly orderNum: number,
    readonly displayName: string,
  ) {}

  static values(): SortOrder[] {
    return [SortOrder.DEFAULT, SortOrder.BALANCE_AMOUNT, SortOrder.EXPENSES, SortOrder.ALPHABETICAL];
  }

  static valueOf(name: string): SortOrder {
    const v = SortOrder.values().find((it) => it.name === name);
    if (v === undefined) throw new Error(`IllegalArgumentException: No enum constant SortOrder.${name}`);
    return v;
  }

  toString(): string {
    return this.name;
  }

  // companion object
  static from(orderNum: number): SortOrder {
    return SortOrder.values().find((it) => it.orderNum === orderNum) ?? SortOrder.DEFAULT;
  }
}
