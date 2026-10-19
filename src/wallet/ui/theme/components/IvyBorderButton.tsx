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
import { asHorizontalBrush, Gradient } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyBorderButton = composable(function IvyBorderButton({
  modifier = Modifier,
  text,
  textStyle = UI.typo.b2.style({
    color: UI.colors.pureInverse,
    fontWeight: FontWeight.Bold,
  }),
  backgroundGradient = Gradient.solid(UI.colors.mediumInverse),
  iconStart = null,
  iconEnd = null,
  iconTint = UI.colors.pureInverse,
  enabled = true,
  wrapContentMode = true,

  padding = 12,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  textStyle?: TextStyle;
  backgroundGradient?: Gradient;
  /** @DrawableRes */
  iconStart?: string | null;
  /** @DrawableRes */
  iconEnd?: string | null;
  iconTint?: ComposeColor;
  enabled?: boolean;
  wrapContentMode?: boolean;

  padding?: Dp;
  onClick: () => void;
}) {
  return (
    <Row
      modifier={modifier
        .clip(UI.shapes.rFull)
        .border(2, enabled ? asHorizontalBrush(backgroundGradient) : new SolidColor(UI.colors.gray), UI.shapes.rFull)
        .clickable(onClick, enabled)}
      verticalAlignment={Alignment.CenterVertically}
    >
      {iconStart != null ? (
        <IconStart icon={iconStart} tint={iconTint} />
      ) : iconEnd != null && !wrapContentMode ? (
        <IconEnd icon={iconEnd} tint={Color.Transparent} />
      ) : (
        <Spacer modifier={Modifier.width(24)} />
      )}

      {!wrapContentMode ? <Spacer modifier={Modifier.weight(1)} /> : null}

      <Text modifier={Modifier.padding({ vertical: padding })} text={text} style={textStyle} />

      {!wrapContentMode ? <Spacer modifier={Modifier.weight(1)} /> : null}

      {iconStart != null && !wrapContentMode ? (
        <IconStart icon={iconStart} tint={Color.Transparent} />
      ) : iconEnd != null ? (
        <IconEnd icon={iconEnd} tint={iconTint} />
      ) : (
        <Spacer modifier={Modifier.width(24)} />
      )}
    </Row>
  );
});

const IconStart = composable(function IconStart({ icon, tint }: { icon: string; tint: ComposeColor }) {
  return (
    <>
      <Spacer modifier={Modifier.width(12)} />

      <Icon modifier={Modifier} painter={painterResource(icon)} contentDescription="icon" tint={tint} />

      <Spacer modifier={Modifier.width(4)} />
    </>
  );
});

const IconEnd = composable(function IconEnd({ icon, tint }: { icon: string; tint: ComposeColor }) {
  return (
    <>
      <Spacer modifier={Modifier.width(4)} />

      <Icon modifier={Modifier} painter={painterResource(icon)} contentDescription="icon" tint={tint} />

      <Spacer modifier={Modifier.width(12)} />
    </>
  );
});

// @Preview PreviewIvyBorderButton omitted
