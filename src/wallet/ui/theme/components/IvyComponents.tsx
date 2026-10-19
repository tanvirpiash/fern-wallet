import type { ReactNode } from 'react';
import { Row } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Offset, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ActionsRow = composable(function ActionsRow({
  modifier = Modifier,
  lineColor = UI.colors.medium,
  children,
}: {
  modifier?: ModifierImpl;
  lineColor?: ComposeColor;
  /** `Content: @Composable RowScope.() -> Unit` */
  children?: ReactNode;
}) {
  return (
    <Row
      modifier={modifier.fillMaxWidth().drawBehind((scope) => {
        const height = scope.size.height;
        const width = scope.size.width;

        scope.drawLine({
          color: lineColor,
          strokeWidth: scope.toPx(2),
          start: new Offset(0, height / 2),
          end: new Offset(width, height / 2),
        });
      })}
      verticalAlignment={Alignment.CenterVertically}
    >
      {children}
    </Row>
  );
});
