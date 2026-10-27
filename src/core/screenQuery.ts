/**
 * `useQuery` for a screen's data (`@fern/core/query`). A screen covered by another one stays mounted (frozen), and
 * its queries kept refetching on every write — e.g. Home, Transactions and Categories all reloaded while the Edit
 * transaction screen closed after Save. While the screen isn't focused its queries are unsubscribed: a write only
 * marks them stale, and they refetch once when the screen shows again — with the data they had until then, also when
 * the unobserved query was removed meanwhile.
 */
import { hashKey, type QueryKey, useQuery, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { createContext, use } from 'react';

/** False inside a part of a screen that is mounted but not shown (Main's other tab): it counts as not focused. */
export const ShownContext = createContext(true);

export function useScreenQuery<TQueryFnData, TData = TQueryFnData, TQueryKey extends QueryKey = QueryKey>(
  options: UseQueryOptions<TQueryFnData, Error, TData, TQueryKey>,
): UseQueryResult<TData, Error> {
  const shown = use(ShownContext);
  const hash = hashKey(options.queryKey);
  return useQuery({
    ...options,
    subscribed: useIsFocused() && shown,
    // Unsubscribed, the query has no observer and is removed after `gcTime` (5 min): back on the screen it would load
    // from nothing (skeleton, every row rendered again). The screen shows what it had for the same query meanwhile.
    placeholderData:
      options.placeholderData ??
      ((previous: TQueryFnData | undefined, previousQuery: { queryHash: string } | undefined) =>
        previousQuery?.queryHash === hash ? previous : undefined),
  } as UseQueryOptions<TQueryFnData, Error, TData, TQueryKey>);
}
