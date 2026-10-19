import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { composable } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import { CircleShape } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { LocalTimeConverter, LocalTimeFormatter, LocalTimeProvider } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { toDisplayShort, type TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { R } from '@ivy/R';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const PeriodSelector = composable(function PeriodSelector({
  period,
  onPreviousMonth,
  onNextMonth,
  onShowChoosePeriodModal,
  modifier = Modifier,
}: {
  period: TimePeriod;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onShowChoosePeriodModal: () => void;
  modifier?: ModifierImpl;
}) {
  return (
    <Row
      modifier={modifier.fillMaxWidth().padding({ horizontal: 16 }).border(2, UI.colors.medium, UI.shapes.rFull)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(20)} />

      {period.month != null ? (
        <IvyIcon
          modifier={Modifier.size(48)
            .clip(CircleShape)
            .clickable(() => {
              onPreviousMonth();
            })
            .padding(8)
            .rotate(-180)}
          icon={R.drawable.ic_arrow_right}
        />
      ) : null}

      <Spacer modifier={Modifier.weight(1)} />

      <Row
        modifier={Modifier.height(48)
          .defaultMinSize(48)
          .clip(UI.shapes.rFull)
          .clickable(() => {
            onShowChoosePeriodModal();
          })}
        verticalAlignment={Alignment.CenterVertically}
        horizontalArrangement={Arrangement.Center}
      >
        <IvyIcon icon={R.drawable.ic_calendar} tint={UI.colors.pureInverse} />

        <Spacer modifier={Modifier.width(4)} />

        <Text
          text={toDisplayShort(
            period,
            /* startDateOfMonth = */ ivyWalletCtx().startDayOfMonth,
            /* timeConverter = */ LocalTimeConverter.current,
            /* timeProvider = */ LocalTimeProvider.current,
            /* timeFormatter = */ LocalTimeFormatter.current,
          )}
          style={UI.typo.b2.style({
            color: UI.colors.pureInverse,
            fontWeight: FontWeight.Bold,
          })}
        />
      </Row>

      <Spacer modifier={Modifier.weight(1)} />

      {period.month != null ? (
        <IvyIcon
          modifier={Modifier.size(48)
            .clip(CircleShape)
            .clickable(() => {
              onNextMonth();
            })
            .padding(8)}
          icon={R.drawable.ic_arrow_right}
        />
      ) : null}

      <Spacer modifier={Modifier.width(20)} />
    </Row>
  );
});

// @Preview Preview omitted
