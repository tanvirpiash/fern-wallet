// UI: Fresh UI (Fern). Kotlin `OnboardingCategories`: created categories (tap → edit), suggestions (tap → create
// it, filtered by name), "Add new" (→ create sheet), Finish when there are categories, Skip when there are none.
import { useState, type ReactNode } from 'react';
import type { Category } from '@fern/features/categories/data/categories';
import { CategoryEditSheet, CategoryRow } from '@fern/fern/components';
import { Button, FText, Icons, ListGroup, Screen, SectionHeader, useFern } from '@fern/fern/ui';
import { toLowerCaseLocal } from '@fern/core/text';
import type { CreateCategoryData } from '@fern/features/categories/logic/categoryCreator';
import { FlowTopBar, StepHeading, SuggestionChips } from '../components';
import { t } from '@fern/core/i18n';

/** Kotlin UI filter: hide suggestions whose name matches an existing category (case-insensitive). */
export function visibleCategorySuggestions(
  suggestions: readonly CreateCategoryData[],
  categories: readonly Category[],
): CreateCategoryData[] {
  const names = categories.map((it) => toLowerCaseLocal(it.name));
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
  categories: readonly Category[];
  suggestions: readonly CreateCategoryData[];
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
          empty ? undefined : <Button label={t('finish')} icon={Icons.Check} onPress={onDone} size="l" fullWidth />
        }
      >
        <StepHeading
          title={t('add_categories')}
          lead={
            empty
              ? 'Categories tell you where your money goes. Start with a few, you can add more any time.'
              : 'Tap a category to change its name, color or icon.'
          }
        />

        {!empty && (
          <ListGroup inset={space.l + 44 + space.m} style={{ marginTop: space.xxl }}>
            {categories.map((c) => (
              <CategoryRow key={c.id} category={c} onPress={() => open(c)} />
            ))}
          </ListGroup>
        )}

        <SectionHeader title={t('suggestions')} style={{ marginTop: space.l }} />
        <FText variant="caption" color="textMuted" style={{ marginBottom: space.m }}>
          Tap a suggestion to add it.
        </FText>
        <SuggestionChips
          suggestions={visible.map((s, i) => ({ key: String(i), name: s.name, color: s.color }))}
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
