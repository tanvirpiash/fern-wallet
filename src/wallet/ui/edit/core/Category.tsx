import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import type { Category as CategoryModel } from '@ivy/data/model/Category';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { R } from '@ivy/R';
import { Gradient, findContrastTextColor, toComposeColor } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyBorderButton } from '@ivy/wallet/ui/theme/components/IvyBorderButton';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import { getCustomIconIdS } from '@ivy/wallet/ui/theme/components/ItemIcon';

// NOTE(port): the model type is imported as `CategoryModel` because this file's composable is named `Category`.

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Category = composable(function Category({
  category,
  onChooseCategory,
}: {
  category: CategoryModel | null;
  onChooseCategory: () => void;
}) {
  if (category != null) {
    return (
      <CategoryButton
        category={category}
        onClick={() => {
          onChooseCategory();
        }}
      />
    );
  } else {
    return (
      <IvyBorderButton
        modifier={Modifier.padding({ start: 24 })}
        iconStart={R.drawable.ic_plus}
        iconTint={UI.colors.pureInverse}
        text={stringResource(R.string.add_category)}
        onClick={() => {
          onChooseCategory();
        }}
      />
    );
  }
});

const CategoryButton = composable(function CategoryButton({
  category,
  onClick,
}: {
  category: CategoryModel;
  onClick: () => void;
}) {
  const contrastColor = findContrastTextColor(toComposeColor(category.color.value));
  return (
    <IvyButton
      modifier={Modifier.padding({ start: 24 })}
      text={category.name.value}
      iconStart={getCustomIconIdS(category.icon?.id ?? null, R.drawable.ic_custom_category_s)}
      backgroundGradient={Gradient.from(category.color.value, category.color.value)}
      textStyle={UI.typo.b2.style({
        color: contrastColor,
        fontWeight: FontWeight.Bold,
      })}
      iconTint={contrastColor}
      hasGlow={false}
      iconEnd={R.drawable.ic_onboarding_next_arrow}
      wrapContentMode={true}
      onClick={onClick}
    />
  );
});
