/**
 * Search screen state (Kotlin `SearchViewModel`): the query (searched on every keystroke) and the matching
 * transactions with date dividers, plus the accounts / categories the rows show.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { runLegacy } from '@ivy/core/legacy';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { ACCOUNTS_TABLE, findAll as findAllAccounts } from '@ivy/features/accounts/data/accounts';
import { CATEGORIES_TABLE } from '@ivy/features/categories/data/categories';
import { EXCHANGE_RATES_TABLE } from '@ivy/features/exchange-rates/data/exchangeRates';
import { findFirst as findSettings, SETTINGS_TABLE } from '@ivy/features/settings/data/settings';
import { TAGS_ASSOCIATION_TABLE, TAGS_TABLE } from '@ivy/features/tags/data/tags';
import { TRANSACTIONS_TABLE } from '@ivy/features/transactions/data/transactions';
import { useShowAccountColors } from '@ivy/features/transactions/hooks/useShowAccountColors';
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
    queryFn: () => runLegacy(CategoryRepository.Tag.use((it) => it.findAll())),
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
