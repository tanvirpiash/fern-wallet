import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { LocalTimeConverter, LocalTimeFormatter, LocalTimeProvider } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import type { Instant } from '@ivy/java/time';
import { R } from '@ivy/R';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const TransactionDateTime = composable(function TransactionDateTime({
  dateTime,
  dueDateTime,
  onEditDate,
  onEditTime,
  modifier = Modifier,
}: {
  dateTime: Instant | null;
  dueDateTime: Instant | null;
  onEditDate: () => void;
  onEditTime: () => void;
  modifier?: ModifierImpl;
}) {
  if (dueDateTime == null || dateTime != null) {
    const localDateTime = LocalTimeConverter.current.toLocalDateTime(dateTime ?? LocalTimeProvider.current.utcNow());
    const timeFormatter = LocalTimeFormatter.current;
    return (
      <>
        <Spacer modifier={modifier.height(12)} />

        <Row
          modifier={Modifier.padding({ horizontal: 16 })
            .fillMaxWidth()
            .clip(UI.shapes.r4)
            .background(UI.colors.medium, UI.shapes.r4)
            .padding({ vertical: 12 })}
          verticalAlignment={Alignment.CenterVertically}
        >
          <Spacer modifier={Modifier.width(16)} />

          <IvyIcon icon={R.drawable.ic_calendar} />

          <Spacer modifier={Modifier.width(8)} />

          <Text
            text={stringResource(R.string.created_on)}
            style={UI.typo.b2.style({
              color: UI.colors.gray,
              fontWeight: FontWeight.Bold,
            })}
          />

          <Spacer modifier={Modifier.width(24)} />
          <Spacer modifier={Modifier.weight(1)} />

          <Text
            text={timeFormatter.format(localDateTime, TimeFormatter.Style.DateOnly({ includeWeekDay: false }))}
            style={UI.typo.nB2.style({
              color: UI.colors.pureInverse,
              fontWeight: FontWeight.ExtraBold,
            })}
            modifier={Modifier.clickable(() => {
              onEditDate();
            })}
          />

          <Text
            text={' ' + timeFormatter.format(localDateTime.toLocalTime())}
            style={UI.typo.nB2.style({
              color: UI.colors.pureInverse,
              fontWeight: FontWeight.ExtraBold,
            })}
            modifier={Modifier.clickable(() => {
              onEditTime();
            })}
          />
          <Spacer modifier={Modifier.width(24)} />
        </Row>
      </>
    );
  }
  return null;
});

// @Preview Preview omitted
