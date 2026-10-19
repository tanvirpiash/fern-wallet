import { Spacer } from '@ivy/compose/foundation/layout';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import type { LocalDate } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import { Month } from '@ivy/legacy/data/model/Month';
import '@ivy/legacy/utils/ComposeExt';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { asHorizontalBrush, findContrastTextColor, Gradient, Ivy } from '@ivy/wallet/ui/theme/IvyColors';
import { WrapContentRow } from '@ivy/wallet/ui/theme/components/WrapContentRow';
import { IvyModal } from './IvyModal';
import { ModalSave, ModalTitle } from './IvyModalComponents';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const MonthPickerModal = overlayComposable(function MonthPickerModal({
  initialDate,
  visible,
  dismiss,
  onMonthSelected,
  id = UUID.randomUUID(),
}: {
  initialDate: LocalDate;
  visible: boolean;
  dismiss: () => void;
  onMonthSelected: (month: number) => void;
  id?: UUID;
}) {
  const selectedMonth = remember(() => mutableStateOf(initialDate.monthValue()));

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalSave
          onClick={() => {
            onMonthSelected(selectedMonth.value);
            dismiss();
          }}
        />
      )}
    >
      <MonthPickerModalContent
        selectedMonth={selectedMonth.value}
        onMonthSelected={(it) => {
          selectedMonth.value = it;
        }}
      />
    </IvyModal>
  );
});

/** NOTE(port): the Kotlin content lambda, extracted because it uses `onScreenStart` (rules of hooks). */
const MonthPickerModalContent = composable(function MonthPickerModalContent({
  selectedMonth,
  onMonthSelected,
}: {
  selectedMonth: number;
  onMonthSelected: (month: number) => void;
}) {
  const view = LocalView.current;
  onScreenStart(() => {
    hideKeyboard(view);
  });

  return (
    <>
      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle text={stringResource(R.string.choose_month)} />

      <Spacer modifier={Modifier.height(24)} />

      <MonthPicker
        selectedMonth={selectedMonth}
        onMonthSelected={(it) => {
          onMonthSelected(it);
        }}
      />

      <Spacer modifier={Modifier.height(56)} />
    </>
  );
});

const MonthPicker = composable(function MonthPicker({
  selectedMonth,
  onMonthSelected,
}: {
  selectedMonth: number;
  onMonthSelected: (month: number) => void;
}) {
  const months = Month.monthsList();

  return (
    <WrapContentRow
      modifier={Modifier.padding({ horizontal: 16 })}
      horizontalMarginBetweenItems={12}
      verticalMarginBetweenRows={12}
      items={months}
      ItemContent={(it: Month) => (
        <MonthButton
          month={it}
          selected={it.monthValue === selectedMonth}
          onClick={() => {
            onMonthSelected(it.monthValue);
          }}
        />
      )}
    />
  );
});

const MonthButton = composable(function MonthButton({
  month,
  selected,
  onClick,
}: {
  month: Month;
  selected: boolean;
  onClick: () => void;
}) {
  const monthColor = Ivy;

  const medium = UI.colors.medium;
  const rFull = UI.shapes.rFull;

  return (
    <Text
      modifier={Modifier.thenIf(selected, (m) => m.drawColoredShadow(monthColor))
        .clip(UI.shapes.rFull)
        .clickable(onClick)
        .thenIf(!selected, (m) => m.border(2, medium, rFull))
        .thenIf(selected, (m) => m.background(asHorizontalBrush(Gradient.solid(monthColor)), rFull))
        .padding({ horizontal: 40, vertical: 12 })}
      text={month.name}
      style={UI.typo.b2.style({
        color: selected ? findContrastTextColor(monthColor) : UI.colors.pureInverse,
        fontWeight: FontWeight.SemiBold,
      })}
    />
  );
});

// @Preview Preview omitted
