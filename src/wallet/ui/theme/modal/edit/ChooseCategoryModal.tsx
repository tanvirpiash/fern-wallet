import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, remember, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import type { Category } from '@ivy/data/model/Category';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { kEquals } from '@ivy/kotlin/equals';
import { UUID } from '@ivy/kotlin/UUID';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { Gradient, findContrastTextColor, toComposeColor } from '@ivy/wallet/ui/theme/IvyColors';
import { ItemIconSDefaultIcon } from '@ivy/wallet/ui/theme/components/ItemIcon';
import { IvyBorderButton } from '@ivy/wallet/ui/theme/components/IvyBorderButton';
import { IvyCircleButton } from '@ivy/wallet/ui/theme/components/IvyCircleButton';
import { WrapContentRow } from '@ivy/wallet/ui/theme/components/WrapContentRow';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalSkip, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ChooseCategoryModal = overlayComposable(function ChooseCategoryModal(props: {
  id?: UUID;
  visible: boolean;
  initialCategory: Category | null;
  categories: readonly Category[];

  showCategoryModal: (category: Category | null) => void;
  onCategoryChanged: (category: Category | null) => void;
  dismiss: () => void;
}) {
  // NOTE(port): Kotlin evaluates the default `id = UUID.randomUUID()` on every call from the parent (not on
  // this modal's own recompositions). In React the `props` object identity changes exactly on parent calls.
  const defaultId = remember(() => UUID.randomUUID(), [props]);
  const { id = defaultId, visible, initialCategory, categories, showCategoryModal, onCategoryChanged, dismiss } = props;

  const selectedCategory = remember(() => mutableStateOf(initialCategory), [initialCategory]);

  const view = LocalView.current;

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalSkip
          onClick={() => {
            save({
              category: selectedCategory.value,
              onCategoryChanged: onCategoryChanged,
              dismiss: dismiss,
            });
          }}
        />
      )}
    >
      {/* NOTE(port): `onScreenStart` inside the modal content runs when the content enters composition. */}
      <OnScreenStart
        start={() => {
          hideKeyboard(view);
        }}
      />

      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle text={stringResource(R.string.choose_category)} />

      <Spacer modifier={Modifier.height(24)} />

      <CategoryPicker
        categories={categories}
        selectedCategory={selectedCategory.value}
        showCategoryModal={showCategoryModal}
        onEditCategory={(it) => {
          showCategoryModal(it);
        }}
        onSelected={(it) => {
          selectedCategory.value = it;
          save({
            shouldDismissModal: it != null,
            category: it,
            onCategoryChanged: onCategoryChanged,
            dismiss: dismiss,
          });
        }}
      />

      <Spacer modifier={Modifier.height(56)} />
    </IvyModal>
  );
});

/** NOTE(port): hosts `onScreenStart { }` called from a modal content lambda (rules of hooks). */
const OnScreenStart = composable(function OnScreenStart({ start }: { start: () => void }) {
  onScreenStart(start);
  return null;
});

function save({
  shouldDismissModal = true,

  category,
  onCategoryChanged,
  dismiss,
}: {
  shouldDismissModal?: boolean;

  category: Category | null;
  onCategoryChanged: (category: Category | null) => void;
  dismiss: () => void;
}): void {
  onCategoryChanged(category);
  if (shouldDismissModal) {
    dismiss();
  }
}

const CategoryPicker = composable(function CategoryPicker({
  categories,
  selectedCategory,
  showCategoryModal,
  onEditCategory,
  onSelected,
}: {
  categories: readonly Category[];
  selectedCategory: Category | null;
  showCategoryModal: (category: Category | null) => void;
  onEditCategory: (category: Category) => void;
  onSelected: (category: Category | null) => void;
}) {
  const data: (Category | AddNewCategory)[] = [];
  data.push(...categories);
  data.push(new AddNewCategory());

  return (
    <WrapContentRow
      modifier={Modifier.padding({ horizontal: 16 })}
      horizontalMarginBetweenItems={12}
      verticalMarginBetweenRows={12}
      items={data}
      ItemContent={(it) =>
        !(it instanceof AddNewCategory) ? (
          // is Category
          <CategoryButton
            category={it as Category}
            selected={kEquals(it, selectedCategory)}
            onClick={() => {
              onSelected(it as Category);
            }}
            onLongClick={() => {
              onEditCategory(it as Category);
            }}
            onDeselect={() => {
              onSelected(null);
            }}
          />
        ) : (
          // is AddNewCategory
          <AddNewButton
            onClick={() => {
              showCategoryModal(null);
            }}
          />
        )
      }
    />
  );
});

const CategoryButton = composable(function CategoryButton({
  category,
  selected,
  onClick,
  onLongClick,
  onDeselect,
}: {
  category: Category;
  selected: boolean;
  onClick: () => void;
  onLongClick: () => void;
  onDeselect: () => void;
}) {
  const categoryColor = toComposeColor(category.color.value);

  const rFull = UI.shapes.rFull;

  const deselectBtnBackground = findContrastTextColor(categoryColor);

  return (
    <Row
      modifier={Modifier.thenIf(selected, (m: ModifierImpl) => m.drawColoredShadow(categoryColor))
        .clip(UI.shapes.rFull)
        .combinedClickable({
          onClick: onClick,
          onLongClick: onLongClick,
        })
        .border(2, selected ? UI.colors.pureInverse : UI.colors.medium, UI.shapes.rFull)
        .thenIf(selected, (m: ModifierImpl) => m.background(categoryColor, rFull))
        .testTag('choose_category_button')}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(selected ? 12 : 8)} />

      <ItemIconSDefaultIcon
        modifier={Modifier.background(categoryColor, CircleShape)}
        iconName={category.icon?.id ?? null}
        defaultIcon={R.drawable.ic_custom_category_s}
        tint={findContrastTextColor(categoryColor)}
      />

      <Text
        modifier={Modifier.padding({ vertical: 12 }).padding({
          start: selected ? 12 : 12,
          end: selected ? 20 : 24,
        })}
        text={category.name.value}
        style={UI.typo.b2.style({
          color: selected ? findContrastTextColor(categoryColor) : UI.colors.pureInverse,
          fontWeight: FontWeight.SemiBold,
        })}
      />

      {selected ? (
        <>
          <IvyCircleButton
            modifier={Modifier.size(32)}
            icon={R.drawable.ic_remove}
            backgroundGradient={Gradient.solid(deselectBtnBackground)}
            tint={findContrastTextColor(deselectBtnBackground)}
            onClick={() => {
              onDeselect();
            }}
          />

          <Spacer modifier={Modifier.width(8)} />
        </>
      ) : null}
    </Row>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const AddNewButton = composable(function AddNewButton({
  modifier = Modifier,
  onClick,
}: {
  modifier?: ModifierImpl;
  onClick: () => void;
}) {
  return (
    <IvyBorderButton
      modifier={modifier}
      text={stringResource(R.string.add_new)}
      backgroundGradient={Gradient.solid(UI.colors.mediumInverse)}
      iconStart={R.drawable.ic_plus}
      textStyle={UI.typo.b2.style({
        color: UI.colors.pureInverse,
        fontWeight: FontWeight.Bold,
      })}
      iconTint={UI.colors.pureInverse}
      padding={10}
      onClick={onClick}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
class AddNewCategory {}

// @Preview PreviewChooseCategoryModal omitted
