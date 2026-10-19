import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { animateColorAsState, animateFloatAsState, type AnimationSpec } from '@ivy/compose/animation';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape, type Color } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { SpacerHor, SpacerWeight } from '@ivy/design/l1_buildingBlocks/Spacers';
import { springBounce } from '@ivy/design/utils/Animation';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const Switch = composable(function Switch({
  modifier = Modifier,
  enabled,
  enabledColor,
  disabledColor,
  animationColor = springBounce(),
  animationMove = springBounce(),
  onEnabledChange,
}: {
  modifier?: ModifierImpl;
  enabled: boolean;
  enabledColor?: Color;
  disabledColor?: Color;
  animationColor?: AnimationSpec;
  animationMove?: AnimationSpec;
  onEnabledChange: (checked: boolean) => void;
}) {
  const enabledColor_ = enabledColor ?? UI.colors.green;
  const disabledColor_ = disabledColor ?? UI.colors.gray;
  const color = animateColorAsState(enabled ? enabledColor_ : disabledColor_, {
    animationSpec: animationColor,
  }).value;
  // NOTE(port): hoisted from the Row content (rules of hooks)
  const weightStart = animateFloatAsState(enabled ? 1 : 0, {
    animationSpec: animationMove,
  }).value;

  const weightEnd = 1 - weightStart;
  return (
    <Row
      modifier={modifier
        .width(40)
        .clip(UI.shapes.rFull)
        .border(2, color, UI.shapes.rFull)
        .clickable(() => {
          onEnabledChange(!enabled);
        })
        .padding({ vertical: 4 })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <SpacerHor width={4} />

      {weightStart > 0 ? <SpacerWeight weight={weightStart} /> : null}

      {/* Circle */}
      <Spacer modifier={Modifier.size(16).background(color, CircleShape)} />

      {weightEnd > 0 ? <SpacerWeight weight={weightEnd} /> : null}

      <SpacerHor width={4} />
    </Row>
  );
});

// @Preview PreviewIvySwitch omitted
