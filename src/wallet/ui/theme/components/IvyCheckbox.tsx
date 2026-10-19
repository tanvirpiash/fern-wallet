import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Icon, painterResource } from '@ivy/compose/image';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { rememberInteractionSource } from '@ivy/legacy/utils/ComposeExt';
import { R } from '@ivy/R';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyCheckbox = composable(function IvyCheckbox({
  modifier = Modifier,
  checked,
  onCheckedChange,
}: {
  modifier?: ModifierImpl;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <Icon
      modifier={modifier
        .size(48)
        .clip(CircleShape)
        .clickable(() => {
          onCheckedChange(!checked);
        })
        .padding(12)}
      painter={painterResource(checked ? R.drawable.ic_checkbox_checked : R.drawable.ic_checkbox_unchecked)}
      contentDescription={null}
      tint={checked ? Color.Unspecified : UI.colors.gray}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvyCheckboxWithText = composable(function IvyCheckboxWithText({
  modifier = Modifier,
  text,
  checked,
  onCheckedChange,
}: {
  modifier?: ModifierImpl;
  text: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <Row
      modifier={modifier.clickableNoIndication(rememberInteractionSource(), () => {
        onCheckedChange(!checked);
      })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <IvyCheckbox checked={checked} onCheckedChange={onCheckedChange} />

      <Spacer modifier={Modifier.width(4)} />

      <Text
        text={text}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.SemiBold,
        })}
      />
    </Row>
  );
});

// @Preview PreviewIvyCheckboxWithText omitted
