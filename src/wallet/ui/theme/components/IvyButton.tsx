import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Icon, painterResource } from '@ivy/compose/image';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, type TextStyle } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Color, SolidColor, type ComposeColor, type Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import '@ivy/legacy/utils/ComposeExt';
import { asHorizontalBrush, GradientIvy, White, type Gradient } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyButton = composable(function IvyButton({
  modifier = Modifier,
  text,
  backgroundGradient = GradientIvy,
  textStyle = UI.typo.b2.style({
    color: White,
    fontWeight: FontWeight.Bold,
  }),
  iconStart = null,
  iconEnd = null,
  iconTint = White,
  enabled = true,
  shadowAlpha = 0.15,
  wrapContentMode = true,
  hasGlow = true,
  padding = 12,
  iconEdgePadding = 12,
  iconTextPadding = 4,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  backgroundGradient?: Gradient;
  textStyle?: TextStyle;
  /** @DrawableRes */
  iconStart?: string | null;
  /** @DrawableRes */
  iconEnd?: string | null;
  iconTint?: ComposeColor;
  enabled?: boolean;
  shadowAlpha?: number;
  wrapContentMode?: boolean;
  hasGlow?: boolean;
  padding?: Dp;
  iconEdgePadding?: Dp;
  iconTextPadding?: Dp;
  onClick: () => void;
}) {
  return (
    <Row
      modifier={modifier
        .thenIf(enabled && hasGlow, (m) =>
          m.drawColoredShadow(
            backgroundGradient.startColor,
            /* alpha = */ shadowAlpha,
            /* borderRadius = */ 0,
            /* shadowRadius = */ 16,
            /* offsetX = */ 0,
            /* offsetY = */ 8,
          ),
        )
        .clip(UI.shapes.rFull)
        .background(enabled ? asHorizontalBrush(backgroundGradient) : new SolidColor(UI.colors.gray), UI.shapes.rFull)
        .clickable(onClick, enabled)}
      verticalAlignment={Alignment.CenterVertically}
    >
      {iconStart != null ? (
        <IconStart
          icon={iconStart}
          tint={iconTint}
          iconEdgePadding={iconEdgePadding}
          iconTextPadding={iconTextPadding}
        />
      ) : iconEnd != null && !wrapContentMode ? (
        <IconEnd
          icon={iconEnd}
          tint={Color.Transparent}
          iconEdgePadding={iconEdgePadding}
          iconTextPadding={iconTextPadding}
        />
      ) : (
        <Spacer modifier={Modifier.width(24)} />
      )}

      {!wrapContentMode ? <Spacer modifier={Modifier.weight(1)} /> : null}

      <Text modifier={Modifier.padding({ vertical: padding })} text={text} style={textStyle} />

      {!wrapContentMode ? <Spacer modifier={Modifier.weight(1)} /> : null}

      {iconStart != null && !wrapContentMode ? (
        <IconStart
          icon={iconStart}
          tint={Color.Transparent}
          iconEdgePadding={iconEdgePadding}
          iconTextPadding={iconTextPadding}
        />
      ) : iconEnd != null ? (
        <IconEnd icon={iconEnd} tint={iconTint} iconEdgePadding={iconEdgePadding} iconTextPadding={iconTextPadding} />
      ) : (
        <Spacer modifier={Modifier.width(24)} />
      )}
    </Row>
  );
});

const IconStart = composable(function IconStart({
  iconEdgePadding,
  iconTextPadding,
  icon,
  tint,
}: {
  iconEdgePadding: Dp;
  iconTextPadding: Dp;
  icon: string;
  tint: ComposeColor;
}) {
  return (
    <>
      <Spacer modifier={Modifier.width(iconEdgePadding)} />

      <Icon modifier={Modifier} painter={painterResource(icon)} contentDescription="icon" tint={tint} />

      <Spacer modifier={Modifier.width(iconTextPadding)} />
    </>
  );
});

const IconEnd = composable(function IconEnd({
  iconEdgePadding,
  iconTextPadding,
  icon,
  tint,
}: {
  iconEdgePadding: Dp;
  iconTextPadding: Dp;
  icon: string;
  tint: ComposeColor;
}) {
  return (
    <>
      <Spacer modifier={Modifier.width(iconTextPadding)} />

      <Icon modifier={Modifier} painter={painterResource(icon)} contentDescription="icon" tint={tint} />

      <Spacer modifier={Modifier.width(iconEdgePadding)} />
    </>
  );
});

// @Preview PreviewIvyButtonWrapContentWithIconStart omitted
// @Preview PreviewIvyButtonFillMaxWidthWithIconStart omitted
// @Preview PreviewIvyButtonWrapContentWithIconEnd omitted
// @Preview PreviewIvyButtonFillMaxWidthWithIconEnd omitted
