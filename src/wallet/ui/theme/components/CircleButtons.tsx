import { Icon, painterResource } from '@ivy/compose/image';
import { composable } from '@ivy/compose/runtime';
import { CircleShape, Color, type ComposeColor, type Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { R } from '@ivy/R';
import { asHorizontalBrush, Gradient } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CloseButton = composable(function CloseButton({
  modifier = Modifier,
  onClick,
}: {
  modifier?: ModifierImpl;
  onClick: () => void;
}) {
  return <CircleButton modifier={modifier} icon={R.drawable.ic_dismiss} contentDescription="close" onClick={onClick} />;
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CircleButton = composable(function CircleButton({
  modifier = Modifier,
  icon,
  contentDescription = 'icon',
  backgroundColor = UI.colors.pure,
  borderColor = UI.colors.medium,
  tint = UI.colors.pureInverse,
  onClick,
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  contentDescription?: string;
  backgroundColor?: ComposeColor;
  borderColor?: ComposeColor;
  tint?: ComposeColor | null;
  onClick: () => void;
}) {
  return (
    <Icon
      modifier={modifier
        .clip(CircleShape)
        .background(backgroundColor, CircleShape)
        .border(2, borderColor, CircleShape)
        .clickable(onClick) // enlarge click area
        .padding(6)}
      painter={painterResource(icon)}
      contentDescription={contentDescription}
      tint={tint ?? Color.Unspecified}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CircleButtonFilled = composable(function CircleButtonFilled({
  modifier = Modifier,
  icon,
  contentDescription = 'icon',
  backgroundColor = UI.colors.medium,
  tint = UI.colors.pureInverse,
  clickAreaPadding = 8,
  onClick,
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  contentDescription?: string;
  backgroundColor?: ComposeColor;
  tint?: ComposeColor | null;
  clickAreaPadding?: Dp;
  onClick: () => void;
}) {
  return (
    <Icon
      modifier={modifier
        .clip(CircleShape)
        .background(backgroundColor, CircleShape)
        .clickable(onClick) // enlarge click area
        .padding(clickAreaPadding)}
      painter={painterResource(icon)}
      contentDescription={contentDescription}
      tint={tint ?? Color.Unspecified}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CircleButtonFilledGradient = composable(function CircleButtonFilledGradient({
  modifier = Modifier,
  icon,
  contentDescription = 'icon',
  iconPadding = 8,
  backgroundGradient = Gradient.solid(UI.colors.medium),
  tint = UI.colors.pureInverse,
  onClick,
}: {
  modifier?: ModifierImpl;
  /** @DrawableRes */
  icon: string;
  contentDescription?: string;
  iconPadding?: Dp;
  backgroundGradient?: Gradient;
  tint?: ComposeColor | null;
  onClick: () => void;
}) {
  return (
    <Icon
      modifier={modifier
        .clip(CircleShape)
        .background(asHorizontalBrush(backgroundGradient), CircleShape)
        .clickable(onClick) // enlarge click area
        .padding(iconPadding)}
      painter={painterResource(icon)}
      contentDescription={contentDescription}
      tint={tint ?? Color.Unspecified}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const BackButton = composable(function BackButton({
  modifier = Modifier,
  onClick,
}: {
  modifier?: ModifierImpl;
  onClick: () => void;
}) {
  return <CircleButton modifier={modifier} icon={R.drawable.ic_back} contentDescription="back" onClick={onClick} />;
});

// @Preview PreviewCloseButton omitted
// @Preview PreviewBackButton omitted
// @Preview PreviewCircleButtonFilled omitted
// @Preview PreviewCircleButtonFilledGradient omitted
