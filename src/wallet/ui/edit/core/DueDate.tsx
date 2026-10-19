import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { LocalTimeFormatter } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import type { Instant } from '@ivy/java/time';
import { R } from '@ivy/R';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const DueDate = composable(function DueDate({
  dueDate,
  onPickDueDate,
}: {
  dueDate: Instant;
  onPickDueDate: () => void;
}) {
  return (
    <DueDateCard
      dueDate={dueDate}
      onClick={() => {
        onPickDueDate();
      }}
    />
  );
});

const DueDateCard = composable(function DueDateCard({ dueDate, onClick }: { dueDate: Instant; onClick: () => void }) {
  return (
    <Row
      modifier={Modifier.fillMaxWidth()
        .padding({ horizontal: 16 })
        .clip(UI.shapes.r4)
        .background(UI.colors.medium, UI.shapes.r4)
        .clickable({ onClick: onClick })
        .padding({ vertical: 20 })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(16)} />

      <IvyIcon icon={R.drawable.ic_planned_payments} />

      <Spacer modifier={Modifier.width(8)} />

      <Text
        text={stringResource(R.string.planned_for)}
        style={UI.typo.b2.style({
          fontWeight: FontWeight.ExtraBold,
          color: UI.colors.pureInverse,
        })}
      />

      <Spacer modifier={Modifier.weight(1)} />

      <Text
        text={LocalTimeFormatter.current.formatLocal(dueDate, TimeFormatter.Style.DateOnly({ includeWeekDay: false }))}
        style={UI.typo.nB2.style({
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

// @Preview Preview_OneTime omitted
