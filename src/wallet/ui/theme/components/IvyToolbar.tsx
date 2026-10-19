import type { ReactNode } from 'react';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import type { Dp } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/wallet/ui/theme/IvyColors';
import { BackButton, CloseButton } from './CircleButtons';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export enum BackButtonType {
  BACK = 'BACK',
  CLOSE = 'CLOSE',
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyToolbar = composable(function IvyToolbar({
  onBack,
  backButtonType = BackButtonType.BACK,
  paddingTop = 16,
  paddingBottom = 16,
  children,
}: {
  onBack: () => void;
  backButtonType?: BackButtonType;
  paddingTop?: Dp;
  paddingBottom?: Dp;
  /** `Content: @Composable RowScope.() -> Unit = { }` */
  children?: ReactNode;
}) {
  return (
    <Row
      modifier={Modifier.fillMaxWidth()
        .gradientCutBackgroundBottom(UI.colors.pure, paddingBottom)
        .padding({ top: paddingTop })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(20)} />

      {(() => {
        switch (backButtonType) {
          case BackButtonType.BACK:
            return (
              <BackButton
                modifier={Modifier.testTag('toolbar_back')}
                onClick={() => {
                  onBack();
                }}
              />
            );

          case BackButtonType.CLOSE:
            return (
              <CloseButton
                modifier={Modifier.testTag('toolbar_close')}
                onClick={() => {
                  onBack();
                }}
              />
            );
        }
      })()}

      {children}
    </Row>
  );
});
