// UI: Fresh UI (Fern). Kotlin `SearchScreen(screen)` contract + behaviour (search on every keystroke, scroll to the
// top when the results change, no upcoming/overdue sections, tap → edit transaction); the layout is new.
import * as Effect from 'effect/Effect';
import { useRef, useState, type ReactNode } from 'react';
import { View, type FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stringResource } from '@ivy/compose/resources';
import { composable, LaunchedEffect } from '@ivy/compose/runtime';
import { openTransaction, TransactionHistoryList, type HistoryListItem } from '@ivy/fern/components';
import { IconButton, Icons, SearchField, useFern } from '@ivy/fern/ui';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import type { SearchScreen as SearchScreenData } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { SearchEvent } from '@ivy/search/SearchEvent';
import { SearchViewModel } from '@ivy/search/SearchViewModel';

/** Kotlin `SearchScreen(screen: SearchScreen)`. `screen` carries no data. */
export const SearchScreen = composable(function SearchScreen({ screen }: { screen: SearchScreenData }): ReactNode {
  void screen;
  const viewModel = screenScopedViewModel(SearchViewModel);
  const uiState = viewModel.uiState();
  const nav = navigation();
  const { colors, space } = useFern();
  const insets = useSafeAreaInsets();

  // Kotlin: `remember { selectEndTextFieldValue(uiState.searchQuery) }` — local text, every change sends Search.
  const [query, setQuery] = useState(() => uiState.searchQuery);
  const onQueryChange = (text: string): void => {
    setQuery(text);
    viewModel.onEvent(SearchEvent.Search({ query: text }));
  };

  const listRef = useRef<FlatList<HistoryListItem>>(null);
  // Kotlin: LaunchedEffect(uiState.transactions) { listState.animateScrollToItem(0) }
  LaunchedEffect([uiState.transactions], () =>
    Effect.sync(() => listRef.current?.scrollToOffset({ offset: 0, animated: true })),
  );

  const blankQuery = query.trim().length === 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          paddingTop: insets.top + space.s,
          paddingBottom: space.m,
          paddingLeft: space.s,
          paddingRight: space.gutter,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs,
          backgroundColor: colors.bg,
        }}
      >
        <IconButton icon={Icons.Back} label="Back" onPress={() => nav.back()} />
        <SearchField
          value={query}
          onChangeText={onQueryChange}
          placeholder={stringResource(R.string.search_transactions)}
          autoFocus
          style={{ flex: 1 }}
        />
      </View>
      <TransactionHistoryList
        listRef={listRef}
        history={uiState.transactions}
        upcoming={null}
        overdue={null}
        baseCurrency={uiState.baseCurrency}
        accounts={uiState.accounts}
        categories={uiState.categories}
        showAccountColors={uiState.shouldShowAccountSpecificColorInTransactions}
        onTransactionPress={(t) => openTransaction(nav, t)}
        // Kotlin passed a no-op here (a dead Pay/Get button); opening the planned payment lets the user pay it there.
        onPayOrGet={(t) => openTransaction(nav, t)}
        bottomInset={insets.bottom + space.xxl}
        flatListProps={{ keyboardDismissMode: 'on-drag' }}
        emptyTitle={blankQuery ? 'Search your transactions' : undefined}
        emptyMessage={
          blankQuery
            ? 'Type a title or a note to find matching transactions.'
            : stringResource(R.string.no_transactions_for_query, query)
        }
      />
    </View>
  );
});
