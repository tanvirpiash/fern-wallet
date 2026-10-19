import type { Account } from '@ivy/legacy/datamodel/Account';

/** @Immutable */
export interface AccountBalance {
  readonly account: Account;
  readonly balance: number;
}

export function AccountBalance(p: AccountBalance): AccountBalance {
  return p;
}
