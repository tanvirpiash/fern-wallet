/**
 * Search screen state (Kotlin `SearchViewModel`): the query (searched on every keystroke) and the matching
 * transactions with date dividers, plus the accounts / categories the rows show.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ACCOUNTS_TABLE, findAll as findAllAccounts } from '@fern/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@fern/features/categories/data/categories';
import { findAllCategories } from '@fern/features/categories/logic/categories';
import { EXCHANGE_RATES_TABLE } from '@fern/features/exchange-rates/data/exchangeRates';
import { findFirst as findSettings, SETTINGS_TABLE } from '@fern/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@fern/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '@fern/features/transactions/data/transactions';
import { useShowAccountColors } from '@fern/features/transactions/hooks/useShowAccountColors';
import { normalizeQuery, searchTransactions } from '../logic/searchTransactions';

export function useSearchScreen() {
  const [query, setQuery] = useState('');
  const normalizedQuery = normalizeQuery(query);
  const showAccountColors = useShowAccountColors();

  const results = useQuery({
    queryKey: ['search', 'results', normalizedQuery],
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
    queryFn: async () => {
      const baseCurrency = (await findSettings()).currency;
      return { baseCurrency, transactions: await searchTransactions(normalizedQuery, baseCurrency) };
    },
    // the previous results stay until the new ones are there (Kotlin replaced them when the search finished)
    placeholderData: keepPreviousData,
  }).data;
  const accounts = useQuery({
    queryKey: ['search', 'accounts'],
    meta: { tables: [ACCOUNTS_TABLE] },
    queryFn: () => findAllAccounts(),
  }).data;
  const categories = useQuery({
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
