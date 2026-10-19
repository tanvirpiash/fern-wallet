import type { Account } from '@ivy/data/model/Account';
import type { Reorderable } from '@ivy/wallet/domain/data/Reorderable';

/**
 * @Immutable
 *
 * NOTE(port): `Reorderable` is polymorphic (used generically by `ReorderModal`), so besides the exported
 * `getItemOrderNum(self)` / `withNewOrderNum(self, n)` functions the factory also attaches them as methods.
 * They use `this`, so `{ ...data, … }` copies keep working.
 */
export interface AccountData extends Reorderable {
  readonly account: Account;
  readonly balance: number;
  readonly balanceBaseCurrency: number | null;
  readonly monthlyExpenses: number;
  readonly monthlyIncome: number;

  getItemOrderNum(): number;
  withNewOrderNum(newOrderNum: number): AccountData;
}

const methods = {
  getItemOrderNum(this: AccountData): number {
    return getItemOrderNum(this);
  },
  withNewOrderNum(this: AccountData, newOrderNum: number): AccountData {
    return withNewOrderNum(this, newOrderNum);
  },
};

export function AccountData(p: Omit<AccountData, 'getItemOrderNum' | 'withNewOrderNum'>): AccountData {
  return { ...p, getItemOrderNum: methods.getItemOrderNum, withNewOrderNum: methods.withNewOrderNum };
}

export function getItemOrderNum(self: AccountData): number {
  return self.account.orderNum;
}

export function withNewOrderNum(self: AccountData, newOrderNum: number): AccountData {
  return {
    ...self,
    account: {
      ...self.account,
      orderNum: newOrderNum,
    },
  };
}
