import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { animateColorAsState, animateFloatAsState } from '@ivy/compose/animation';
import { composable } from '@ivy/compose/runtime';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { springBounce } from '@ivy/legacy/utils/IvyAnimation';
import { Gray, Green } from '@ivy/wallet/ui/theme/IvyColors';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IvySwitch = composable(function IvySwitch({
  modifier = Modifier,
  enabled,
  onEnabledChange,
}: {
  modifier?: ModifierImpl;
  enabled: boolean;
  onEnabledChange: (checked: boolean) => void;
}) {
  const color = animateColorAsState(enabled ? Green : Gray, { animationSpec: springBounce() }).value;

  // NOTE(port): hoisted from inside the Row content (rules of hooks).
  const weightStart = animateFloatAsState(enabled ? 1 : 0, { animationSpec: springBounce() }).value;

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
      <Spacer modifier={Modifier.width(4)} />

      {weightStart > 0 ? <Spacer modifier={Modifier.weight(weightStart)} /> : null}

      {/* Circle */}
      <Spacer modifier={Modifier.size(16).background(color, CircleShape)} />

      {weightEnd > 0 ? <Spacer modifier={Modifier.weight(weightEnd)} /> : null}

      <Spacer modifier={Modifier.width(4)} />
    </Row>
  );
});

// @Preview PreviewIvySwitch omitted
