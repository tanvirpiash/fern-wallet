import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import type { TagId } from '@ivy/data/model/Tag';
import { Orange3 } from '@ivy/design/l0_system/Colors';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import type { ImmutableList } from '@ivy/kotlin/collections';
import { R } from '@ivy/R';
import { IvyBorderButton } from '@ivy/wallet/ui/theme/components/IvyBorderButton';
import { IvyButton } from '@ivy/wallet/ui/theme/components/IvyButton';
import { findContrastTextColor, Gradient } from '@ivy/wallet/ui/theme/IvyColors';

export const AddTagButton = composable(function AddTagButton({
  transactionAssociatedTags,
  onClick,
}: {
  transactionAssociatedTags: ImmutableList<TagId>;
  onClick: () => void;
}) {
  if (transactionAssociatedTags.length > 0) {
    return <ViewTagsButton transactionTags={transactionAssociatedTags} onClick={onClick} />;
  } else {
    return <AddTagsButton onClick={onClick} />;
  }
});

const ViewTagsButton = composable(function ViewTagsButton({
  transactionTags,
  onClick,
}: {
  transactionTags: ImmutableList<TagId>;
  onClick: () => void;
}) {
  const contrastColor = findContrastTextColor(Orange3);
  return (
    <IvyButton
      modifier={Modifier.padding({ start: 24 })}
      text={transactionTags.length <= 1 ? `${transactionTags.length}\t Tag` : `${transactionTags.length}\t Tags`}
      backgroundGradient={Gradient.solid(Orange3)}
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

const AddTagsButton = composable(function AddTagsButton({ onClick }: { onClick: () => void }) {
  return (
    <IvyBorderButton
      modifier={Modifier.padding({ start: 24 })}
      iconStart={R.drawable.ic_plus}
      iconTint={UI.colors.pureInverse}
      text={stringResource(R.string.add_tags)}
      onClick={onClick}
    />
  );
});
