import { Box, Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text, TextAlign } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { CircleShape } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import { rangeTo } from '@ivy/kotlin/collections';
import { UUID } from '@ivy/kotlin/UUID';
import { R } from '@ivy/R';
import { Ivy, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyModal } from './IvyModal';
import { ModalTitle } from './IvyModalComponents';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const ChooseStartDateOfMonthModal = overlayComposable(function ChooseStartDateOfMonthModal({
  id = UUID.randomUUID(),
  visible,
  selectedStartDateOfMonth,

  dismiss,
  onStartDateOfMonthSelected,
}: {
  id?: UUID;
  visible: boolean;
  selectedStartDateOfMonth: number;

  dismiss: () => void;
  onStartDateOfMonthSelected: (startDateOfMonth: number) => void;
}) {
  return (
    <IvyModal id={id} visible={visible} dismiss={dismiss} PrimaryAction={() => null}>
      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle text={stringResource(R.string.choose_start_date_of_month)} />

      <Spacer modifier={Modifier.height(32)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={1}
        toInclusive={5}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={6}
        toInclusive={10}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={11}
        toInclusive={15}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={16}
        toInclusive={20}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={21}
        toInclusive={25}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={26}
        toInclusive={30}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(16)} />

      <NumberRow
        selectedNumber={selectedStartDateOfMonth}
        fromInclusive={31}
        toInclusive={31}
        onClick={(it) => {
          save(it, onStartDateOfMonthSelected, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(8)} />
    </IvyModal>
  );
});

function save(
  number: number,

  onStartDateOfMonthSelected: (startDateOfMonth: number) => void,
  dismiss: () => void,
): void {
  onStartDateOfMonthSelected(number);
  dismiss();
}

/** NOTE(port): Kotlin receiver `ColumnScope` dropped. */
const NumberRow = composable(function NumberRow({
  selectedNumber,
  fromInclusive,
  toInclusive,
  onClick,
}: {
  selectedNumber: number;
  fromInclusive: number;
  toInclusive: number;
  onClick: (number: number) => void;
}) {
  return (
    <Row modifier={Modifier.align(Alignment.CenterHorizontally)} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(24)} />

      {rangeTo(fromInclusive, toInclusive).map((number) => (
        <NumberRowItem
          key={number}
          number={number}
          selectedNumber={selectedNumber}
          onClick={onClick}
        />
      ))}

      <Spacer modifier={Modifier.width(24)} />
    </Row>
  );
});

/** NOTE(port): the body of the Kotlin `for` loop in `NumberRow` (one `NumberView` + `Spacer` per number). */
function NumberRowItem({
  number,
  selectedNumber,
  onClick,
}: {
  number: number;
  selectedNumber: number;
  onClick: (number: number) => void;
}) {
  return (
    <>
      <NumberView
        number={number}
        selected={number === selectedNumber}
        onClick={(it) => {
          onClick(it);
        }}
      />

      <Spacer modifier={Modifier.width(20)} />
    </>
  );
}

const NumberView = composable(function NumberView({
  number,
  selected,
  onClick,
}: {
  number: number;
  selected: boolean;
  onClick: (number: number) => void;
}) {
  return (
    <Box
      modifier={Modifier.size(48)
        .clip(CircleShape)
        .border(2, selected ? Ivy : UI.colors.medium, CircleShape)
        .thenIf(selected, (m) => m.background(Ivy, CircleShape))
        .clickable(() => {
          onClick(number);
        })}
      contentAlignment={Alignment.Center}
    >
      <Text
        text={number.toString()}
        style={UI.typo.nB2.style({
          fontWeight: FontWeight.ExtraBold,
          color: selected ? White : UI.colors.pureInverse,
          textAlign: TextAlign.Center,
        })}
      />
    </Box>
  );
});

// @Preview Preview omitted
