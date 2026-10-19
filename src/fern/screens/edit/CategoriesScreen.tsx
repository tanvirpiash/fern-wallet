// UI: Fresh UI (Fern). Logic 1:1 with Kotlin `CategoriesScreen` (default/compact cards, search bar feature flag,
// sort modal applies on tap, long press → reorder, tap → category transactions, add → category modal); the layout is
// the new design.
import { useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { CategoriesScreenEvent as E } from '@ivy/categories/CategoriesScreenEvent';
import { CategoriesViewModel } from '@ivy/categories/CategoriesViewModel';
import { withNewOrderNum, type CategoryData } from '@ivy/categories/CategoryData';
import {
  CategoryEditSheet,
  CategoryRow,
  categoryEditPropsFrom,
  openCategoryTransactions,
  ReorderItemLabel,
  ReorderSheet,
} from '@ivy/fern/components';
import {
  EmptyState,
  Fab,
  IconButton,
  Icons,
  ListRow,
  Radio,
  Screen,
  SearchField,
  Sheet,
  SkeletonRow,
  TopBar,
  useFern,
  type FernIcon,
} from '@ivy/fern/ui';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import type { CategoriesScreen as CategoriesScreenData } from '@ivy/navigation/Screens';
import { R } from '@ivy/R';
import { SortOrder } from '@ivy/wallet/domain/data/SortOrder';
import { EditIcons, groupedRowStyle, modalDataOf } from './parts';

/** Kotlin `CategoriesScreen(screen)`. */
export const CategoriesScreen = composable(function CategoriesScreen(_props: {
  screen: CategoriesScreenData;
}): ReactNode {
  const viewModel = screenScopedViewModel(CategoriesViewModel);
  const state = viewModel.uiState();
  const onEvent = (event: E): void => viewModel.onEvent(event);

  const nav = navigation();
  const { colors, radius, space } = useFern();
  const [query, setQuery] = useState('');

  const compact = state.compactCategoriesModeEnabled;
  const categories = state.categories;
  // the VM sets the base currency right before it loads the categories
  const loading = state.baseCurrency === '';

  const addCategory = (): void => onEvent(E.OnCategoryModalVisible({ categoryModalData: modalDataOf(null) }));

  const renderItem = ({ item, index }: { item: CategoryData; index: number }): ReactNode => {
    const open = (): void => openCategoryTransactions(nav, item.category.id.value);
    // Kotlin: long press opens the reorder modal
    const reorder = (): void => onEvent(E.OnReorderModalVisible({ visible: true }));
    if (compact) {
      return (
        <View style={groupedRowStyle(index, categories.length, colors, radius.l)}>
          <CategoryRow
            category={item.category}
            stats={item}
            currency={state.baseCurrency}
            variant="compact"
            onPress={open}
            onLongPress={reorder}
          />
        </View>
      );
    }
    return (
      <CategoryRow
        category={item.category}
        stats={item}
        currency={state.baseCurrency}
        variant="default"
        onPress={open}
        onLongPress={reorder}
        style={{ marginBottom: space.s }}
      />
    );
  };

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={stringResource(R.string.categories)}
          onBack={() => nav.back()}
          actions={
            <>
              <IconButton
                icon={EditIcons.SortBy}
                label={stringResource(R.string.sort_by)}
                onPress={() => onEvent(E.OnSortOrderModalVisible({ visible: true }))}
              />
              <IconButton
                icon={EditIcons.Reorder}
                label={stringResource(R.string.reorder)}
                onPress={() => onEvent(E.OnReorderModalVisible({ visible: true }))}
              />
            </>
          }
        />
      }
      fab={<Fab icon={Icons.Add} label={stringResource(R.string.add_category)} onPress={addCategory} extended />}
    >
      <FlatList
        data={loading ? [] : categories}
        keyExtractor={(item) => item.category.id.value}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: 120, flexGrow: 1 }}
        ListHeaderComponent={
          state.showCategorySearchBar ? (
            <SearchField
              value={query}
              onChangeText={(queryString) => {
                setQuery(queryString);
                onEvent(E.OnSearchQueryUpdate({ queryString }));
              }}
              style={{ marginBottom: space.l }}
            />
          ) : undefined
        }
        ListEmptyComponent={
          loading ? (
            <View
              style={{
                backgroundColor: colors.surface,
                borderRadius: radius.l,
                borderWidth: 1,
                borderColor: colors.border,
                overflow: 'hidden',
              }}
            >
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </View>
          ) : query.trim() !== '' ? (
            <EmptyState icon={Icons.Search} title="No matching categories" message={`Nothing matches "${query}".`} />
          ) : (
            <EmptyState
              icon={Icons.Categories}
              title="No categories"
              message="Categories group your transactions. Add one to get started."
              action={stringResource(R.string.add_category)}
              onAction={addCategory}
              style={{ flex: 1, justifyContent: 'center' }}
            />
          )
        }
      />

      <ReorderSheet
        visible={state.reorderModalVisible}
        onDismiss={() => onEvent(E.OnReorderModalVisible({ visible: false }))}
        title={stringResource(R.string.reorder)}
        items={categories}
        keyOf={(item) => item.category.id.value}
        renderItem={(item) => (
          <ReorderItemLabel
            iconName={item.category.icon?.id ?? 'category'}
            color={item.category.color.value}
            title={item.category.name.value}
          />
        )}
        // The legacy reorder modal gave moved items a new `orderNum`; the VM re-sorts by it (SortOrder.DEFAULT), so
        // number the new order here.
        onReordered={(items) => onEvent(E.OnReorder({ newOrder: items.map((it, i) => withNewOrderNum(it, i)) }))}
      />

      <CategoryEditSheet
        {...categoryEditPropsFrom(state.categoryModalData)}
        onDismiss={() => onEvent(E.OnCategoryModalVisible({ categoryModalData: null }))}
        onCreate={(createCategoryData) => onEvent(E.OnCreateCategory({ createCategoryData }))}
        // Kotlin: `onEditCategory = { }` (the Categories screen only creates)
        onEdit={() => {}}
      />

      <SortSheet
        visible={state.sortModalVisible}
        onDismiss={() => onEvent(E.OnSortOrderModalVisible({ visible: false }))}
        items={state.sortOrderItems}
        selected={state.sortOrder}
        // Kotlin: the (search-filtered) list is re-sorted and the order saved
        onSelect={(sortOrder) => onEvent(E.OnReorder({ newOrder: state.categories, sortOrder }))}
      />
    </Screen>
  );
});

// ---------------------------------------------------------------- SortSheet

const SORT_ICONS: Record<string, FernIcon> = {
  DEFAULT: Icons.Star,
  BALANCE_AMOUNT: Icons.Coins,
  EXPENSES: Icons.Expense,
  ALPHABETICAL: EditIcons.SortBy,
};

/** Kotlin `SortModal`: tapping an order applies it and closes. */
function SortSheet({
  visible,
  onDismiss,
  items,
  selected,
  onSelect,
}: {
  visible: boolean;
  onDismiss: () => void;
  items: readonly SortOrder[];
  selected: SortOrder;
  onSelect: (sortOrder: SortOrder) => void;
}): ReactNode {
  const { space } = useFern();
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={stringResource(R.string.sort_by)}>
      <View style={{ gap: space.xxs }}>
        {items.map((it) => (
          <ListRow
            key={it.name}
            title={it.displayName}
            icon={SORT_ICONS[it.name] ?? Icons.Sort}
            trailing={
              <Radio
                selected={it === selected}
                onPress={() => {
                  onSelect(it);
                  onDismiss();
                }}
              />
            }
            onPress={() => {
              onSelect(it);
              onDismiss();
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}
