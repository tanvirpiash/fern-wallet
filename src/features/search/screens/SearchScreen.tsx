/**
 * Search (`useSearchScreen`): Kotlin `SearchScreen` behaviour (search on every keystroke, scroll to the top when the
 * results change, no upcoming/overdue sections, tap → edit transaction); the layout is the Fern design.
 */
import { router } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import type { FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '@fern/core/i18n';
import { openTransaction, TransactionHistoryList, type HistoryListItem } from '@fern/fern/components';
import { Icons, Screen, SearchField, TopBar, useFern } from '@fern/fern/ui';
import { useSearchScreen } from '../hooks/useSearchScreen';

export function SearchScreen(): ReactNode {
  const s = useSearchScreen();
  const { space } = useFern();
  const insets = useSafeAreaInsets();

  const listRef = useRef<FlatList<HistoryListItem>>(null);
  // Kotlin: LaunchedEffect(uiState.transactions) { listState.animateScrollToItem(0) }
  const results = s.transactions;
  useEffect(() => {
    if (results != null) listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [results]);

  return (
    <Screen
      padded={false}
      insetBottom={false}
      topBar={
        <TopBar
          onBack={() => router.back()}
          content={
            <SearchField value={s.query} onChangeText={s.setQuery} placeholder={t('search_transactions')} autoFocus />
          }
        />
      }
    >
      <TransactionHistoryList
        listRef={listRef}
        history={results ?? []}
        upcoming={null}
        overdue={null}
        baseCurrency={s.baseCurrency}
        accounts={s.accounts}
        categories={s.categories}
        showAccountColors={s.showAccountColors}
        onTransactionPress={(trn) => openTransaction(trn)}
        // Kotlin passed a no-op here (a dead Pay/Get button); opening the planned payment lets the user pay it there.
        onPayOrGet={(trn) => openTransaction(trn)}
        bottomInset={insets.bottom + space.xxl}
        flatListProps={{ keyboardDismissMode: 'on-drag' }}
        emptyIcon={s.blankQuery ? Icons.Search : undefined}
        emptyTitle={s.blankQuery ? 'Search your transactions' : undefined}
        emptyMessage={
          s.blankQuery
            ? 'Type a title or a note to find matching transactions.'
            : t('no_transactions_for_query', s.query)
        }
      />
    </Screen>
  );
}
