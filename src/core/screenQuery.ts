/**
 * `useQuery` for a screen's data (`@fern/core/query`). A screen covered by another one stays mounted (frozen), and
 * its queries kept refetching on every write — e.g. Home, Transactions and Categories all reloaded while the Edit
 * transaction screen closed after Save. While the screen isn't focused its queries are unsubscribed: a write only
 * marks them stale, and they refetch once when the screen shows again.
 */
import { type QueryKey, useQuery, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { createContext, use } from 'react';

/** False inside a part of a screen that is mounted but not shown (Main's other tab): it counts as not focused. */
export const ShownContext = createContext(true);

export function useScreenQuery<TQueryFnData, TData = TQueryFnData, TQueryKey extends QueryKey = QueryKey>(
  options: UseQueryOptions<TQueryFnData, Error, TData, TQueryKey>,
): UseQueryResult<TData, Error> {
  const shown = use(ShownContext);
  return useQuery({ ...options, subscribed: useIsFocused() && shown });
}
