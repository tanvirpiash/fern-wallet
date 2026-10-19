import type { ReactNode } from 'react';
import { Column } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Alignment, Arrangement, type ArrangementImpl } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import '@ivy/design/utils/Compose';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const ColumnRoot = composable(function ColumnRoot({
  modifier = Modifier,
  statusBarPadding = true,
  navigationBarsPadding = true,
  verticalArrangement = Arrangement.Top,
  horizontalAlignment = Alignment.Start,
  children,
}: {
  modifier?: ModifierImpl;
  statusBarPadding?: boolean;
  navigationBarsPadding?: boolean;
  verticalArrangement?: ArrangementImpl;
  horizontalAlignment?: Alignment;
  /** `Content: @Composable ColumnScope.() -> Unit` */
  children?: ReactNode;
}) {
  return (
    <Column
      modifier={modifier
        .fillMaxSize()
        .thenIf(statusBarPadding, (m) => m.statusBarsPadding())
        .thenIf(navigationBarsPadding, (m) => m.navigationBarsPadding())}
      horizontalAlignment={horizontalAlignment}
      verticalArrangement={verticalArrangement}
    >
      {children}
    </Column>
  );
});
