import { Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Size, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { Green, Ivy, Orange, Red } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ProgressBar = composable(function ProgressBar({
  modifier = Modifier,
  notFilledColor = UI.colors.pure,
  positiveProgress = true,
  percent,
}: {
  modifier?: ModifierImpl;
  notFilledColor?: ComposeColor;
  positiveProgress?: boolean;
  percent: number;
}) {
  return (
    <Spacer
      modifier={modifier
        .clip(UI.shapes.r4)
        .background(notFilledColor)
        .drawBehind((scope) => {
          scope.drawRect({
            color:
              percent <= 0.25
                ? positiveProgress
                  ? Red
                  : Green
                : percent <= 0.5
                  ? positiveProgress
                    ? Orange
                    : Ivy
                  : percent <= 0.75
                    ? positiveProgress
                      ? Ivy
                      : Orange
                    : positiveProgress
                      ? Green
                      : Red,
            size: new Size(scope.size.width * percent, scope.size.height),
          });
        })}
    />
  );
});

// @Preview Preview omitted
