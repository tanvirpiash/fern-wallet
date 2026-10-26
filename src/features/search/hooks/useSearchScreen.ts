/**
 * Search screen state (Kotlin `SearchViewModel`): the query (searched after a pause in typing) and the matching
 * transactions with date dividers, plus the accounts / categories the rows show. The transactions are loaded once
 * (again only after a write) and searched in memory.
 */
import { keepPreviousData } from '@tanstack/react-query';
import { useScreenQuery } from '@fern/core/screenQuery';
import { useEffect, useState } from 'react';
import { ACCOUNTS_TABLE, findAll as findAllAccounts } from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { findAllCategories } from '@fern/features/categories/logic/categories';
import { EXCHANGE_RATES_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { findFirst as findSettings, SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@fern/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { useShowAccountColors } from '@fern/features/transactions/hooks/useShowAccountColors';
import { loadSearchSource, normalizeQuery, searchIn } from '../logic/searchTransactions';

const SEARCH_DEBOUNCE_MS = 200;

/** `value`, once it stopped changing for `ms`. */
function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

export function useSearchScreen() {
  const [query, setQuery] = useState('');
  const searchedQuery = useSettled(normalizeQuery(query), SEARCH_DEBOUNCE_MS);
  const showAccountColors = useShowAccountColors();

  const source = useScreenQuery({
    queryKey: ['search', 'source'],
    // also the tables the date dividers' totals read: a change there searches again
    meta: {
      tables: [
        TRANSACTIONS_TABLE,
        ACCOUNTS_TABLE,
        SETTINGS_TABLE,
        EXCHANGE_RATES_TABLE,
        TAGS_TABLE,
        TAGS_ASSOCIATION_TABLE,
      ],
    },
    queryFn: async () => ({ baseCurrency: (await findSettings()).currency, ...(await loadSearchSource()) }),
  });
  const loaded = source.data;
  const results = useScreenQuery({
    queryKey: ['search', 'results', searchedQuery, source.dataUpdatedAt],
    enabled: loaded != null,
    queryFn: async () => ({
      baseCurrency: loaded!.baseCurrency,
      transactions: await searchIn(loaded!, searchedQuery, loaded!.baseCurrency),
    }),
    // the previous results stay until the new ones are there (Kotlin replaced them when the search finished)
    placeholderData: keepPreviousData,
  }).data;
  const accounts = useScreenQuery({
    queryKey: ['search', 'accounts'],
    meta: { tables: [ACCOUNTS_TABLE] },
    queryFn: () => findAllAccounts(),
  }).data;
  const categories = useScreenQuery({
    queryKey: ['search', 'categories'],
    meta: { tables: [CATEGORIES_TABLE] },
    queryFn: () => findAllCategories(),
  }).data;

  return {
    query,
    setQuery,
    blankQuery: query.trim().length === 0,
    /** null until the first search finished */
    transactions: results?.transactions ?? null,
    baseCurrency: results?.baseCurrency ?? '',
    accounts: accounts ?? [],
    categories: categories ?? [],
    showAccountColors,
  };
}
