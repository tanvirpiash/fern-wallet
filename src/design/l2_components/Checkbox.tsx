import { Row } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, type TextStyle } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { IvyIcon } from '@ivy/design/l1_buildingBlocks/IvyIcon';
import { SpacerHor } from '@ivy/design/l1_buildingBlocks/Spacers';
import { rememberInteractionSource } from '@ivy/design/utils/Compose';
import { R } from '@ivy/R';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Checkbox = composable(function Checkbox({
  modifier = Modifier,
  checked,
  contentDescription = 'checkbox',
  onCheckedChange,
}: {
  modifier?: ModifierImpl;
  checked: boolean;
  contentDescription?: string;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <IvyIcon
      modifier={modifier
        .size(48)
        .clip(CircleShape)
        .clickable(() => {
          onCheckedChange(!checked);
        })
        .padding({ all: 12 })}
      icon={checked ? R.drawable.ic_checkbox_checked : R.drawable.ic_checkbox_unchecked}
      contentDescription={contentDescription}
      tint={checked ? Color.Unspecified : UI.colors.gray}
    />
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CheckboxWithText = composable(function CheckboxWithText({
  modifier = Modifier,
  checked,
  text,
  textStyle,
  onCheckedChange,
}: {
  modifier?: ModifierImpl;
  checked: boolean;
  text: string;
  textStyle?: TextStyle;
  onCheckedChange: (checked: boolean) => void;
}) {
  const textStyle_ =
    textStyle ??
    UI.typo.b2.style({
      color: UI.colors.pureInverse,
      fontWeight: FontWeight.SemiBold,
    });
  const interactionSource = rememberInteractionSource();
  return (
    <Row
      modifier={modifier.clickableNoIndication(interactionSource, () => {
        onCheckedChange(!checked);
      })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Checkbox checked={checked} onCheckedChange={onCheckedChange} />

      <SpacerHor width={4} />

      <Text modifier={Modifier} text={text} style={textStyle_} />
    </Row>
  );
});

// @Preview PreviewIvyCheckboxWithText omitted
