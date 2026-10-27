// Fresh UI (Fern). Behaviour of Kotlin `CategoriesScreen` (default/compact cards, search bar feature flag, sort modal
// applies on tap, long press → reorder, tap → category transactions, add → category modal); the layout is the new
// design.
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { t } from '@fern/core/i18n';
import { runAction } from '@fern/core/failures';
import {
  CategoryEditSheet,
  CategoryRow,
  MissingRatesBanner,
  openCategoryTransactions,
  ReorderItemLabel,
  ReorderSheet,
} from '@fern/fern/components';
import {
  EmptyState,
  Fab,
  GroupedRow,
  groupPosition,
  IconButton,
  Icons,
  RadioRow,
  Screen,
  SearchField,
  Sheet,
  SkeletonList,
  TopBar,
  useFern,
  type FernIcon,
} from '@fern/fern/ui';
import { useCategoriesScreen } from '../hooks/useCategoriesScreen';
import type { CategoryData } from '../logic/categoryList';
import type { SortOrder } from '../logic/sortOrder';

export function CategoriesScreen(): ReactNode {
  const screen = useCategoriesScreen();
  const { space } = useFern();

  const compact = screen.compactCategoriesModeEnabled;
  const categories = screen.categories;
  const currency = screen.baseCurrency ?? '';
  const query = screen.searchQuery;

  const addCategory = (): void => screen.setCategoryModalVisible(true);

  const renderItem = ({ item, index }: { item: CategoryData; index: number }): ReactNode => {
    const open = (): void => openCategoryTransactions(item.category.id);
    // Kotlin: long press opens the reorder modal
    const reorder = (): void => screen.setReorderModalVisible(true);
    if (compact) {
      return (
        <GroupedRow position={groupPosition(index, categories.length)} dividerInset={space.l + 44 + space.m}>
          <CategoryRow
            category={item.category}
            stats={item}
            currency={currency}
            variant="compact"
            onPress={open}
            onLongPress={reorder}
          />
        </GroupedRow>
      );
    }
    return (
      <CategoryRow
        category={item.category}
        stats={item}
        currency={currency}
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
          title={t('categories')}
          onBack={() => router.back()}
          actions={
            <>
              <IconButton icon={Icons.SortBy} label={t('sort_by')} onPress={() => screen.setSortModalVisible(true)} />
              <IconButton
                icon={Icons.Reorder}
                label={t('reorder')}
                onPress={() => screen.setReorderModalVisible(true)}
              />
            </>
          }
        />
      }
      fab={<Fab icon={Icons.Add} label={t('add_category')} onPress={addCategory} extended />}
    >
      <FlatList
        strictMode
        data={screen.loading ? [] : categories}
        keyExtractor={(item) => item.category.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.fabClearance, flexGrow: 1 }}
        ListHeaderComponent={
          screen.showCategorySearchBar || screen.missingCurrencies.length > 0 ? (
            <View style={{ gap: space.l, marginBottom: space.l }}>
              <MissingRatesBanner currencies={screen.missingCurrencies} />
              {screen.showCategorySearchBar && <SearchField value={query} onChangeText={screen.setSearchQuery} />}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          screen.loading ? (
            <SkeletonList count={4} grouped={compact} variant={compact ? 'row' : 'card'} stats={!compact} />
          ) : query.trim() !== '' ? (
            <EmptyState
              icon={Icons.Search}
              title="No matching categories"
              message={`Nothing matches "${query}".`}
              fill
            />
          ) : (
            <EmptyState
              icon={Icons.Categories}
              title="No categories"
              message="Categories group your transactions. Add one to get started."
              action={t('add_category')}
              onAction={addCategory}
              fill
            />
          )
        }
      />

      <ReorderSheet
        visible={screen.reorderModalVisible}
        onDismiss={() => screen.setReorderModalVisible(false)}
        title={t('reorder')}
        items={categories}
        keyOf={(item) => item.category.id}
        renderItem={(item) => (
          <ReorderItemLabel
            iconName={item.category.icon ?? 'category'}
            color={item.category.color}
            title={item.category.name}
          />
        )}
        onReordered={(items) => runAction('reorder categories', screen.saveOrder(items))}
      />

      <CategoryEditSheet
        visible={screen.categoryModalVisible}
        category={null}
        onDismiss={() => screen.setCategoryModalVisible(false)}
        onCreate={(data) => runAction('create category', screen.createCategory(data))}
        // Kotlin: `onEditCategory = { }` (the Categories screen only creates)
        onEdit={() => {}}
      />

      <SortSheet
        visible={screen.sortModalVisible}
        onDismiss={() => screen.setSortModalVisible(false)}
        items={screen.sortOrderItems}
        selected={screen.sortOrder}
        onSelect={(sortOrder) => runAction('sort categories', screen.sortBy(sortOrder))}
      />
    </Screen>
  );
}

// ---------------------------------------------------------------- SortSheet

const SORT_ICONS: Record<SortOrder['name'], FernIcon> = {
  DEFAULT: Icons.Star,
  BALANCE_AMOUNT: Icons.Coins,
  EXPENSES: Icons.Expense,
  ALPHABETICAL: Icons.SortBy,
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
    <Sheet visible={visible} onDismiss={onDismiss} title={t('sort_by')}>
      <View style={{ gap: space.xxs }}>
        {items.map((it) => (
          <RadioRow
            key={it.name}
            title={it.displayName}
            icon={SORT_ICONS[it.name]}
            selected={it.name === selected.name}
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
