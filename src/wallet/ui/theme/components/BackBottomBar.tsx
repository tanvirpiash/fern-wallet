import type { ReactNode } from 'react';
import { Spacer } from '@ivy/compose/foundation/layout';
import { LocalDensity } from '@ivy/compose/platform';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { navigationBarInset, toDensityDp } from '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';
import '@ivy/wallet/ui/theme/IvyColors';
import { CircleButton } from './CircleButtons';
import { ActionsRow } from './IvyComponents';

/**
 * Kotlin receiver `BoxWithConstraintsScope.BackBottomBar` dropped.
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const BackBottomBar = composable(function BackBottomBar(props: {
  bottomInset?: Dp;
  onBack: () => void;
  PrimaryAction: () => ReactNode;
}) {
  // default `bottomInset = navigationBarInset().toDensityDp()` (hoisted: composable default value)
  const defaultBottomInset = toDensityDp(navigationBarInset());
  const { bottomInset = defaultBottomInset, onBack, PrimaryAction } = props;
  const density = LocalDensity.current;
  return (
    <ActionsRow
      modifier={Modifier.align(Alignment.BottomCenter)
        .gradientCutBackgroundTop(UI.colors.pure, density)
        .padding({ bottom: bottomInset })
        .padding({ bottom: 16 })}
    >
      <Spacer modifier={Modifier.width(20)} />

      <CircleButton
        modifier={Modifier.rotate(180)}
        icon={R.drawable.ic_arrow_right}
        onClick={() => {
          onBack();
        }}
      />

      <Spacer modifier={Modifier.weight(1)} />

      {PrimaryAction()}

      <Spacer modifier={Modifier.width(20)} />
    </ActionsRow>
  );
});
