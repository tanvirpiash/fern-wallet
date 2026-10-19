import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable, mutableStateOf, remember } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { toIntOrNull } from '@ivy/kotlin/Kotlin';
import '@ivy/design/l0_system/TypographyExt';
import { forDisplay } from '@ivy/legacy/IntervalTypeExt';
import { selectEndTextFieldValue } from '@ivy/legacy/utils/ComposeExt';
import { capitalizeLocal } from '@ivy/legacy/utils/UtilExt';
import { isNotNullOrBlank } from '@ivy/legacy/utils/ValidationExt';
import { R } from '@ivy/R';
import { asHorizontalBrush, Gradient, GradientIvy, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyIcon } from './IvyIcon';
import { IvyNumberTextField } from './IvyNumberTextField';

const RepeatIntervalCharLimit = 5;

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const IntervalPickerRow = composable(function IntervalPickerRow({
  intervalN,
  intervalType,

  onSetIntervalN,
  onSetIntervalType,
}: {
  intervalN: number;
  intervalType: IntervalType;

  onSetIntervalN: (intervalN: number) => void;
  onSetIntervalType: (intervalType: IntervalType) => void;
}) {
  // NOTE(port): hoisted from inside the Row content (rules of hooks).
  const interNTextFieldValue = remember(() => mutableStateOf(selectEndTextFieldValue(String(intervalN))), [intervalN]);

  const validInput = intervalN > 0 && isNotNullOrBlank(interNTextFieldValue.value.text);

  return (
    <Row verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      <IvyNumberTextField
        modifier={Modifier.background(
          validInput ? asHorizontalBrush(GradientIvy) : asHorizontalBrush(Gradient.solid(UI.colors.medium)),
          UI.shapes.rFull,
        ).padding({ vertical: 12 })}
        value={interNTextFieldValue.value}
        textColor={validInput ? White : UI.colors.pureInverse}
        hint="0"
        onValueChanged={(it) => {
          const filteredText = it.text.substring(0, RepeatIntervalCharLimit);
          if (it.text !== interNTextFieldValue.value.text) {
            // `try { onSetIntervalN(filteredText.toInt()) } catch (e: Exception) {}`
            const n = toIntOrNull(filteredText);
            if (n != null) {
              try {
                onSetIntervalN(n);
              } catch (_e) {
                // ignored
              }
            }
          }
          interNTextFieldValue.value = it.copy({ text: filteredText });
        }}
      />

      <Spacer modifier={Modifier.width(12)} />

      <IntervalTypeSelector
        intervalN={intervalN}
        intervalType={intervalType}
        onSetIntervalType={(it) => {
          onSetIntervalType(it);
        }}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

/** Kotlin receiver `RowScope.IntervalTypeSelector` dropped. */
const IntervalTypeSelector = composable(function IntervalTypeSelector({
  intervalN,
  intervalType,

  onSetIntervalType,
}: {
  intervalN: number;
  intervalType: IntervalType;

  onSetIntervalType: (intervalType: IntervalType) => void;
}) {
  return (
    <Row
      modifier={Modifier.weight(1).border(2, UI.colors.medium, UI.shapes.rFull)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(20)} />

      <IvyIcon
        modifier={Modifier.size(48)
          .clip(CircleShape)
          .clickable(() => {
            onSetIntervalType(
              (() => {
                switch (intervalType) {
                  case IntervalType.DAY:
                    return IntervalType.YEAR;
                  case IntervalType.WEEK:
                    return IntervalType.DAY;
                  case IntervalType.MONTH:
                    return IntervalType.WEEK;
                  case IntervalType.YEAR:
                    return IntervalType.MONTH;
                }
              })(),
            );
          })
          .padding(8)
          .rotate(-180)}
        icon={R.drawable.ic_arrow_right}
        contentDescription="interval_type_arrow_left"
      />

      <Spacer modifier={Modifier.weight(1)} />

      <Text
        text={capitalizeLocal(forDisplay(intervalType, intervalN))}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.Bold,
        })}
      />

      <Spacer modifier={Modifier.weight(1)} />

      <IvyIcon
        modifier={Modifier.size(48)
          .clip(CircleShape)
          .clickable(() => {
            onSetIntervalType(
              (() => {
                switch (intervalType) {
                  case IntervalType.DAY:
                    return IntervalType.WEEK;
                  case IntervalType.WEEK:
                    return IntervalType.MONTH;
                  case IntervalType.MONTH:
                    return IntervalType.YEAR;
                  case IntervalType.YEAR:
                    return IntervalType.DAY;
                }
              })(),
            );
          })
          .padding(8)}
        icon={R.drawable.ic_arrow_right}
        contentDescription="interval_type_arrow_right"
      />

      <Spacer modifier={Modifier.width(20)} />
    </Row>
  );
});

// @Preview Preview omitted
