import { Box } from '@ivy/compose/foundation/layout';
import { Image, painterResource } from '@ivy/compose/image';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { SolidColor, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import { asHorizontalBrush, type Gradient } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const OnboardingButton = composable(function OnboardingButton({
  modifier = Modifier,
  text,
  textColor,
  backgroundGradient,
  iconStart = null,
  hasNext = false,
  enabled = true,
  onClick,
}: {
  modifier?: ModifierImpl;
  text: string;
  textColor: ComposeColor;
  backgroundGradient: Gradient;
  /** @DrawableRes */
  iconStart?: string | null;
  hasNext?: boolean;
  enabled?: boolean;
  onClick: () => void;
}) {
  // NOTE(port): the runtime `Box` sizes itself by its first child, so the Text (the tallest child in
  // Compose) is emitted first; the icons are overlaid and aligned like in Kotlin. They never overlap
  // the Text, so drawing order is visually unchanged.
  return (
    <Box
      modifier={modifier
        .thenIf(enabled, (m) =>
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
        .background(enabled ? asHorizontalBrush(backgroundGradient) : new SolidColor(UI.colors.gray), UI.shapes.rFull)
        .clickable(onClick, enabled)}
      contentAlignment={Alignment.Center}
    >
      <Text
        modifier={Modifier.padding({ vertical: 16 })}
        text={text}
        style={UI.typo.b2.style({
          color: textColor,
          fontWeight: FontWeight.Bold,
        })}
      />

      {iconStart != null ? (
        <Image
          modifier={Modifier.align(Alignment.CenterStart).padding({ vertical: 8 }).padding({ start: 24 })}
          painter={painterResource(iconStart)}
          contentDescription="iconStart"
        />
      ) : null}

      {hasNext && enabled ? (
        <Image
          modifier={Modifier.align(Alignment.CenterEnd).padding({ vertical: 8 }).padding({ end: 24 })}
          painter={painterResource(R.drawable.ic_onboarding_next_arrow)}
          contentDescription="next"
        />
      ) : null}
    </Box>
  );
});

// @Preview PreviewOnboardingTextField omitted
// @Preview PreviewOnboardingButton omitted
