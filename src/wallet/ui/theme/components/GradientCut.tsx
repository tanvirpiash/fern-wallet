import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/utils/Compose';
import { nn } from '@ivy/kotlin/Kotlin';
import { asVerticalBrush, Gradient, Transparent } from '@ivy/wallet/ui/theme/IvyColors';

/**
 * Kotlin receiver `BoxWithConstraintsScope.GradientCutBottom` dropped.
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const GradientCutBottom = composable(function GradientCutBottom({
  height = 96,
  alpha = 1,
  zIndex = null,
}: {
  height?: Dp;
  alpha?: number;
  zIndex?: number | null;
}) {
  return (
    <Spacer
      modifier={Modifier.fillMaxWidth()
        .height(height)
        .thenIf(zIndex != null, (m) => m.zIndex(nn(zIndex)))
        .background(asVerticalBrush(Gradient({ startColor: Transparent, endColor: UI.colors.pure })))
        .align(Alignment.BottomCenter)
        .alpha(alpha)}
    />
  );
});
