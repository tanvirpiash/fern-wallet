import type { ReactNode } from 'react';
import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { rememberInteractionSource } from '@ivy/legacy/utils/ComposeExt';
import '@ivy/legacy/utils/ComposeExt';
import type { DrawableRes } from '@ivy/R/drawable';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const PrimaryAttributeColumn = composable(function PrimaryAttributeColumn({
  icon,
  title,
  TitleRowExtra = null,
  onClick,
  children,
}: {
  icon: DrawableRes;
  title: string;
  TitleRowExtra?: (() => ReactNode) | null;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <Column
      modifier={Modifier.padding({ horizontal: 16 })
        .fillMaxWidth()
        .clip(UI.shapes.r4)
        .border(2, UI.colors.medium, UI.shapes.r4)
        .clickableNoIndication(rememberInteractionSource(), onClick)}
    >
      <Spacer modifier={Modifier.height(12)} />

      <Row modifier={Modifier.padding({ horizontal: 16 })} verticalAlignment={Alignment.CenterVertically}>
        <IvyIcon icon={icon} />

        <Spacer modifier={Modifier.width(8)} />

        <Text
          text={title}
          style={UI.typo.b2.style({
            color: UI.colors.pureInverse,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        {TitleRowExtra?.() ?? null}
      </Row>

      {children}
    </Column>
  );
});

// @Preview PreviewPrimaryAttributeColumn omitted
