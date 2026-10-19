import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import { Color, Dp, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { IvyIcon } from './IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyOutlinedButton = composable(function IvyOutlinedButton({
  modifier = Modifier,
  text,
  iconStart,
  solidBackground = false,
  minWidth = Dp.Unspecified,
  minHeight = Dp.Unspecified,
  iconTint = UI.colors.pureInverse,
  borderColor = UI.colors.medium,
  textColor = UI.colors.pureInverse,
  padding = 12,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  /** @DrawableRes */
  iconStart: string | null;
  solidBackground?: boolean;
  minWidth?: Dp;
  minHeight?: Dp;
  iconTint?: ComposeColor;
  borderColor?: ComposeColor;
  textColor?: ComposeColor;
  padding?: Dp;
  onClick: () => void;
}) {
  const pure = UI.colors.pure;
  const rFull = UI.shapes.rFull;
  return (
    <Row
      modifier={modifier
        .clip(UI.shapes.rFull)
        .clickable(onClick)
        // NOTE(port): Dp.Unspecified (NaN) means "no minimum", like Compose.
        .defaultMinSize(Number.isNaN(minWidth) ? undefined : minWidth, Number.isNaN(minHeight) ? undefined : minHeight)
        .border(2, borderColor, UI.shapes.rFull)
        .thenIf(solidBackground, (m) => m.background(pure, rFull))}
      verticalAlignment={Alignment.CenterVertically}
      horizontalArrangement={Arrangement.Center}
    >
      {iconStart != null ? (
        <>
          <Spacer modifier={Modifier.width(12)} />

          <IvyIcon icon={iconStart} tint={iconTint} />
          <Spacer modifier={Modifier.width(4)} />
        </>
      ) : (
        <Spacer modifier={Modifier.width(24)} />
      )}

      <Text
        modifier={Modifier.padding({ vertical: padding, horizontal: 4 })}
        text={text}
        style={UI.typo.b2.style({
          fontWeight: FontWeight.Bold,
          color: textColor,
        })}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

export const IvyOutlinedButtonFillMaxWidth = composable(function IvyOutlinedButtonFillMaxWidth({
  modifier = Modifier,
  text,
  iconStart,
  solidBackground = false,
  iconTint = UI.colors.pureInverse,
  borderColor = UI.colors.medium,
  textColor = UI.colors.pureInverse,
  padding = 16,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  /** @DrawableRes */
  iconStart: string | null;
  solidBackground?: boolean;
  iconTint?: ComposeColor;
  borderColor?: ComposeColor;
  textColor?: ComposeColor;
  padding?: Dp;
  onClick: () => void;
}) {
  const pure = UI.colors.pure;
  const rFull = UI.shapes.rFull;
  return (
    <Row
      modifier={modifier
        .fillMaxWidth()
        .clip(UI.shapes.rFull)
        .clickable(onClick)
        .border(2, borderColor, UI.shapes.rFull)
        .thenIf(solidBackground, (m) => m.background(pure, rFull))}
      verticalAlignment={Alignment.CenterVertically}
    >
      {iconStart != null ? (
        <>
          <Spacer modifier={Modifier.width(12)} />

          <IvyIcon icon={iconStart} tint={iconTint} />
        </>
      ) : null}

      <Spacer modifier={Modifier.weight(1)} />

      <Text
        modifier={Modifier.padding({ vertical: padding })}
        text={text}
        style={UI.typo.b2.style({
          fontWeight: FontWeight.Bold,
          color: textColor,
        })}
      />

      <Spacer modifier={Modifier.weight(1)} />

      {iconStart != null ? (
        <>
          <Spacer modifier={Modifier.width(12)} />

          <IvyIcon icon={iconStart} tint={Color.Transparent} />
        </>
      ) : null}
    </Row>
  );
});

// @Preview Preview_FillMaxWidth omitted
