import type { Account } from '@ivy/legacy/datamodel/Account';

export function filterExcluded(accounts: readonly Account[]): Account[] {
  return accounts.filter((it) => it.includeInBalance);
}

export function accountCurrency(account: Account, baseCurrency: string): string {
  return account.currency ?? baseCurrency;
}
