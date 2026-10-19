// UI: Fresh UI (Fern). Kotlin `OnboardingCategories`: created categories (tap → edit), suggestions (tap → create
// it, filtered by name), "Add new" (→ create sheet), Finish when there are categories, Skip when there are none.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import { CategoryEditSheet, CategoryRow } from '@ivy/fern/components';
import { Button, Card, Divider, FText, Icons, Screen, SectionHeader, useFern } from '@ivy/fern/ui';
import type { ImmutableList } from '@ivy/kotlin/collections';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import type { CreateCategoryData } from '@ivy/wallet/domain/deprecated/logic/model/CreateCategoryData';
import { FlowTopBar, StepHeading, SuggestionChips } from '../shared/components';

/** Kotlin UI filter: hide suggestions whose name matches an existing category (case-insensitive). */
export function visibleCategorySuggestions(
  suggestions: readonly CreateCategoryData[],
  categories: readonly Category[],
): CreateCategoryData[] {
  const names = categories.map((it) => toLowerCaseLocal(it.name.value));
  return suggestions.filter((s) => !names.includes(toLowerCaseLocal(s.name)));
}

export function CategoriesStep({
  categories,
  suggestions,
  onBack,
  onCreateCategory,
  onEditCategory,
  onDone,
  onSkip,
}: {
  categories: ImmutableList<Category>;
  suggestions: ImmutableList<CreateCategoryData>;
  onBack: () => void;
  onCreateCategory: (data: CreateCategoryData) => void;
  onEditCategory: (updatedCategory: Category) => void;
  onDone: () => void;
  onSkip: () => void;
}): ReactNode {
  const { space } = useFern();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetCategory, setSheetCategory] = useState<Category | null>(null);
  const open = (category: Category | null): void => {
    setSheetCategory(category);
    setSheetOpen(true);
  };

  const visible = visibleCategorySuggestions(suggestions, categories);
  const empty = categories.length === 0;

  return (
    <>
      <Screen
        scroll
        topBar={<FlowTopBar onBack={onBack} hasSkip={empty} onSkip={onSkip} step={4} />}
        footer={
          empty ? undefined : (
            <Button label={stringResource(R.string.finish)} icon={Icons.Check} onPress={onDone} size="l" fullWidth />
          )
        }
      >
        <StepHeading
          title={stringResource(R.string.add_categories)}
          lead={
            empty
              ? 'Categories tell you where your money goes. Start with a few, you can add more any time.'
              : 'Tap a category to change its name, color or icon.'
          }
        />

        {!empty && (
          <Card padding={0} style={{ marginTop: space.xxl }}>
            {categories.map((c, i) => (
              <View key={c.id.value}>
                {i > 0 && <Divider inset={space.l + 44 + space.m} />}
                <CategoryRow category={c} onPress={() => open(c)} />
              </View>
            ))}
          </Card>
        )}

        <SectionHeader title={stringResource(R.string.suggestions)} style={{ marginTop: space.l }} />
        <FText variant="caption" color="textMuted" style={{ marginBottom: space.m }}>
          Tap a suggestion to add it.
        </FText>
        <SuggestionChips
          suggestions={visible.map((s, i) => ({ key: String(i), name: s.name, color: s.color.toArgb() }))}
          onAdd={(key) => {
            const s = visible[Number(key)];
            if (s) onCreateCategory(s);
          }}
          onAddNew={() => open(null)}
        />
      </Screen>

      <CategoryEditSheet
        visible={sheetOpen}
        onDismiss={() => setSheetOpen(false)}
        category={sheetCategory}
        autoFocus={sheetCategory == null}
        onCreate={onCreateCategory}
        onEdit={onEditCategory}
      />
    </>
  );
}
