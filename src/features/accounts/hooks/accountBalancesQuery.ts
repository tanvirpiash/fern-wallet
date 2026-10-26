/**
 * The all-time account balances as one cached query, shared by the screens that show them (Home, Accounts tab,
 * Balance, an account's transactions): a month swipe or the next screen reuses them instead of scanning every
 * transaction again (user decision 2026-10-26). Writes to transactions or accounts, the app coming back to the
 * foreground (a transaction dated later today may count by now) and a new day read them again.
 */
import { queryClient } from '@fern/core/query';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { ACCOUNTS_TABLE } from '../data/accounts';
import { accountBalances, type AccountBalances } from '../logic/balance';

const accountBalancesQuery = {
  queryKey: ['accountBalances'],
  meta: { tables: [TRANSACTIONS_TABLE, ACCOUNTS_TABLE], now: true },
  queryFn: () => accountBalances(),
};

/** The shared balances: cached, read again only once a write or a resume made them stale. */
export function fetchAccountBalances(): Promise<AccountBalances> {
  return queryClient.fetchQuery(accountBalancesQuery);
}
