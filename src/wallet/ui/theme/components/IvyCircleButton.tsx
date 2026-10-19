import { composable } from '@ivy/compose/runtime';
import { SolidColor, type ComposeColor, type Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/utils/Compose';
import '@ivy/legacy/utils/ComposeExt';
import { asHorizontalBrush, asVerticalBrush, GradientIvy, White, type Gradient } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyIcon } from './IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyCircleButton = composable(function IvyCircleButton({
  modifier = Modifier,
  backgroundPadding = 0,
  backgroundGradient = GradientIvy,
  horizontalGradient = true,
  icon,
  tint = White,
  enabled = true,
  hasShadow = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  backgroundPadding?: Dp;
  backgroundGradient?: Gradient;
  horizontalGradient?: boolean;
  /** @DrawableRes */
  icon: string;
  tint?: ComposeColor;
  enabled?: boolean;
  hasShadow?: boolean;
  onClick: () => void;
}) {
  return (
    <IvyIcon
      modifier={modifier
        .thenIf(enabled && hasShadow, (m) =>
          m.drawColoredShadow(
            backgroundGradient.startColor,
            undefined,
            /* borderRadius = */ 0,
            /* shadowRadius = */ 16,
            /* offsetX = */ 0,
            /* offsetY = */ 8,
          ),
        )
        .clip(UI.shapes.rFull)
        .background(
          enabled
            ? horizontalGradient
              ? asHorizontalBrush(backgroundGradient)
              : asVerticalBrush(backgroundGradient)
            : new SolidColor(UI.colors.gray),
          UI.shapes.rFull,
        )
        .clickable(onClick, enabled)
        .padding(backgroundPadding)}
      icon={icon}
      tint={tint}
      contentDescription="circle button"
    />
  );
});

// @Preview PreviewIvyCircleButton_Enabled omitted
// @Preview PreviewIvyCircleButton_Disabled omitted
