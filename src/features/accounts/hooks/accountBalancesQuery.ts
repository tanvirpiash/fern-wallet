/**
 * The all-time account balances as one cached query, shared by the screens that show them (Home, Accounts tab,
 * Balance, an account's transactions): a month swipe or the next screen reuses them instead of scanning every
 * transaction again (user decision 2026-10-26). Writes to transactions or accounts, the app coming back to the
 * foreground (a transaction dated later today may count by now) and a new day read them again.
 */
import type { Query } from '@tanstack/react-query';
import { queryClient, readSettled } from '@fern/core/query';
import { nowInstant } from '@fern/core/time/clock';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { ACCOUNTS_TABLE } from '../data/accounts';
import { currentAccountBalances, type AccountBalances, type CurrentBalances } from '../logic/balance';

const TABLES = [TRANSACTIONS_TABLE, ACCOUNTS_TABLE];

const accountBalancesQuery = {
  queryKey: ['accountBalances'],
  meta: { tables: TABLES, now: true },
  // several screens join one scan: one joining after a write gets balances that include it
  queryFn: () => readSettled(TABLES, () => currentAccountBalances()),
  // balances up to "now" are stale once now reaches the next dated transaction (one added for later today)
  staleTime: (query: Query<CurrentBalances>) => {
    const until = query.state.data?.until;
    return until == null || nowInstant().isBefore(until) ? Infinity : 0;
  },
};

/** The shared balances: cached, read again only once a write, a resume or the next dated transaction made them stale. */
export async function fetchAccountBalances(): Promise<AccountBalances> {
  return (await queryClient.fetchQuery(accountBalancesQuery)).balances;
}
