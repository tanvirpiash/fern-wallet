import * as Effect from 'effect/Effect';
import { useRef } from 'react';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyRow, rememberLazyListState, rememberScrollState, type ScrollState } from '@ivy/compose/foundation/lazy';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import {
  composable,
  DisposableEffect,
  mutableStateOf,
  overlayComposable,
  remember,
  rememberCoroutineScope,
} from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { LocalTimeConverter, LocalTimeProvider } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import type { LocalDateTime } from '@ivy/java/time';
import { kEquals, kIndexOf } from '@ivy/kotlin/equals';
import { nn } from '@ivy/kotlin/Kotlin';
import { UUID } from '@ivy/kotlin/UUID';
import { FromToTimeRange } from '@ivy/legacy/data/model/FromToTimeRange';
import { LastNTimeRange } from '@ivy/legacy/data/model/LastNTimeRange';
import { Month } from '@ivy/legacy/data/model/Month';
import { isValid, TimePeriod } from '@ivy/legacy/data/model/TimePeriod';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { dateNowUTC, formatDateOnlyWithYear } from '@ivy/legacy/utils/DateExt';
import { R } from '@ivy/R';
import { asHorizontalBrush, Gradient, GradientIvy, Gray, Green, White } from '@ivy/wallet/ui/theme/IvyColors';
import { CircleButtonFilled } from '@ivy/wallet/ui/theme/components/CircleButtons';
import { IntervalPickerRow } from '@ivy/wallet/ui/theme/components/IntervalPickerRow';
import { IvyDividerLine } from '@ivy/wallet/ui/theme/components/IvyDivider';
import { IvyModal } from './IvyModal';
import { ModalSet } from './IvyModalComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface ChoosePeriodModalData {
  readonly id: UUID;
  readonly period: TimePeriod;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function ChoosePeriodModalData(p: Omit<ChoosePeriodModalData, 'id'> & { id?: UUID }): ChoosePeriodModalData {
  return { id: p.id ?? UUID.randomUUID(), period: p.period };
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const ChoosePeriodModal = overlayComposable(function ChoosePeriodModal({
  modal,

  dismiss,
  onPeriodSelected,
}: {
  modal: ChoosePeriodModalData | null;

  dismiss: () => void;
  onPeriodSelected: (period: TimePeriod) => void;
}) {
  const period = remember(() => mutableStateOf<TimePeriod | null>(modal?.period ?? null), [modal]);

  const ivyContext = ivyWalletCtx();
  const modalScrollState = rememberScrollState();

  return (
    <IvyModal
      id={modal?.id ?? null}
      visible={modal != null}
      dismiss={dismiss}
      scrollState={modalScrollState}
      PrimaryAction={() => (
        <ModalSet
          enabled={period.value != null && isValid(nn(period.value))}
          onClick={() => {
            if (period.value != null) {
              ivyContext.updateSelectedPeriodInMemory(nn(period.value));
              dismiss();
              onPeriodSelected(nn(period.value));
            }
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <ChooseMonth
        selectedMonthYear={
          period.value?.month != null
            ? MonthYear({ month: period.value.month, year: period.value?.year ?? dateNowUTC().year() })
            : null
        }
        onSelected={(it) => {
          period.value = TimePeriod({
            month: it.month,
            year: it.year,
          });
        }}
      />

      <Spacer modifier={Modifier.height(32)} />

      <IvyDividerLine modifier={Modifier.fillMaxWidth().padding({ horizontal: 24 })} />

      <Spacer modifier={Modifier.height(32)} />

      <FromToRange
        timeRange={period.value?.fromToRange ?? null}
        onSelected={(it) => {
          period.value = TimePeriod({
            fromToRange: it,
          });
        }}
      />

      <Spacer modifier={Modifier.height(32)} />

      <LastNPeriod
        modalScrollState={modalScrollState}
        lastNTimeRange={period.value?.lastNRange ?? null}
        onSelected={(it) => {
          period.value = TimePeriod({
            lastNRange: it,
          });
        }}
      />

      <Spacer modifier={Modifier.height(32)} />

      <AllTime
        timeRange={period.value?.fromToRange ?? null}
        onSelected={(it) => {
          period.value = TimePeriod({
            fromToRange: it,
          });
        }}
      />

      <Spacer modifier={Modifier.height(24)} />
    </IvyModal>
  );
});

/** NOTE(port): Kotlin receiver `ColumnScope` dropped. */
const ChooseMonth = composable(function ChooseMonth({
  selectedMonthYear,
  onSelected,
}: {
  selectedMonthYear: MonthYear | null;
  onSelected: (monthYear: MonthYear) => void;
}) {
  const currentYear = dateNowUTC().year();
  const months = remember(
    () =>
      Month.monthsList()
        .map((it) => MonthYear({ month: it, year: currentYear - 1 }))
        .concat(Month.monthsList().map((it) => MonthYear({ month: it, year: currentYear })))
        .concat(Month.monthsList().map((it) => MonthYear({ month: it, year: currentYear + 1 }))),
    [currentYear],
  );

  const state = rememberLazyListState();

  const coroutineScope = rememberCoroutineScope();
  onScreenStart(() => {
    if (selectedMonthYear != null) {
      const selectedMonthIndex = kIndexOf(months, selectedMonthYear);
      if (selectedMonthIndex !== -1) {
        coroutineScope.launch(state.scrollToItem(selectedMonthIndex));
      }
    } else {
      const currentMonthYear = MonthYear({
        month: Month.fromMonthValue(dateNowUTC().monthValue()),
        year: currentYear,
      });
      const currentMonthIndex = kIndexOf(months, currentMonthYear);
      if (currentMonthIndex !== -1) {
        coroutineScope.launch(state.scrollToItem(currentMonthIndex));
      }
    }
  });

  return (
    <>
      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.choose_month)}
        style={UI.typo.b1.style({
          color: selectedMonthYear != null ? UI.colors.pureInverse : Gray,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(24)} />

      <LazyRow state={state} verticalAlignment={Alignment.CenterVertically}>
        {(scope) => {
          scope.item(() => <Spacer modifier={Modifier.width(12)} />);

          scope.items(months, (monthYear) => (
            // NOTE(port): a lazy item's children are laid out along the main axis; the RN item wrapper is a column.
            <Row verticalAlignment={Alignment.CenterVertically}>
              <MonthButton
                selected={kEquals(monthYear, selectedMonthYear)}
                text={forDisplay(monthYear, currentYear)}
                onClick={() => {
                  onSelected(monthYear);
                }}
              />

              <Spacer modifier={Modifier.width(12)} />
            </Row>
          ));
        }}
      </LazyRow>
    </>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface MonthYear {
  readonly month: Month;
  readonly year: number;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function MonthYear(p: MonthYear): MonthYear {
  return p;
}

/** `MonthYear.forDisplay(currentYear)` */
export function forDisplay(self: MonthYear, currentYear: number): string {
  if (self.year !== currentYear) {
    // not current year
    return `${self.month.name}, ${self.year}`;
  } else {
    // current year
    return self.month.name;
  }
}

const MonthButton = composable(function MonthButton({
  selected,
  text,
  modifier = Modifier,
  onClick,
}: {
  selected: boolean;
  text: string;
  modifier?: ModifierImpl;
  onClick: () => void;
}) {
  const background = selected ? GradientIvy : Gradient.solid(UI.colors.medium);
  return (
    <Text
      modifier={modifier
        .clip(UI.shapes.rFull)
        .background(asHorizontalBrush(background), UI.shapes.rFull)
        .clickable(() => {
          onClick();
        })
        .padding({ horizontal: 24 })
        .padding({ vertical: 12 })}
      text={text}
      style={UI.typo.b2.style({
        fontWeight: FontWeight.Bold,
        color: selected ? White : Gray,
      })}
    />
  );
});

/** NOTE(port): Kotlin receiver `ColumnScope` dropped. */
const FromToRange = composable(function FromToRange({
  timeRange,
  onSelected,
}: {
  timeRange: FromToTimeRange | null;
  onSelected: (timeRange: FromToTimeRange | null) => void;
}) {
  const converter = LocalTimeConverter.current;
  return (
    <>
      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.or_custom_range)}
        style={UI.typo.b1.style({
          color: timeRange != null ? UI.colors.pureInverse : Gray,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <IntervalFromToDate
        border={IntervalBorder.FROM}
        dateTime={timeRange?.from != null ? converter.toLocalDateTime(timeRange.from) : null}
        otherEndDateTime={timeRange?.to != null ? converter.toLocalDateTime(timeRange.to) : null}
        onSelected={(from) => {
          onSelected(
            from == null && timeRange?.to == null
              ? null
              : timeRange != null
                ? {
                    ...timeRange,
                    from: from != null ? converter.toUTC(from) : null,
                  }
                : FromToTimeRange({
                    from: from != null ? converter.toUTC(from) : null,
                    to: null,
                  }),
          );
        }}
      />

      <Spacer modifier={Modifier.height(12)} />

      <IntervalFromToDate
        border={IntervalBorder.TO}
        dateTime={timeRange?.to != null ? converter.toLocalDateTime(timeRange.to) : null}
        otherEndDateTime={timeRange?.from != null ? converter.toLocalDateTime(timeRange.from) : null}
        onSelected={(to) => {
          onSelected(
            timeRange?.from == null && to == null
              ? null
              : timeRange != null
                ? {
                    ...timeRange,
                    to: to != null ? converter.toUTC(to.plusDays(1).minusNanos(1)) : null,
                  }
                : FromToTimeRange({
                    from: null,
                    to: to != null ? converter.toUTC(to) : null,
                  }),
          );
        }}
      />
    </>
  );
});

const IntervalFromToDate = composable(function IntervalFromToDate({
  border,
  dateTime,
  otherEndDateTime,
  onSelected,
}: {
  border: IntervalBorder;
  dateTime: LocalDateTime | null;
  otherEndDateTime: LocalDateTime | null;
  onSelected: (dateTime: LocalDateTime | null) => void;
}) {
  const ivyContext = ivyWalletCtx();

  return (
    <Row
      modifier={Modifier.padding({ horizontal: 24 })
        .fillMaxWidth()
        .clip(UI.shapes.rFull)
        .border(2, UI.colors.medium, UI.shapes.rFull)
        .clickable(() => {
          ivyContext.datePicker(
            border === IntervalBorder.TO ? (otherEndDateTime?.toLocalDate()?.plusDays(1) ?? null) : null,
            border === IntervalBorder.FROM ? (otherEndDateTime?.toLocalDate()?.minusDays(1) ?? null) : null,
            dateTime?.toLocalDate() ?? null,
            (it) => {
              onSelected(it.atStartOfDay());
            },
          );
        })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(32)} />

      <Text
        modifier={Modifier.padding({ vertical: 16 })}
        text={border === IntervalBorder.FROM ? stringResource(R.string.from) : stringResource(R.string.to)}
        style={UI.typo.b2.style({
          fontWeight: FontWeight.ExtraBold,
          color: dateTime != null ? Green : UI.colors.pureInverse,
        })}
      />

      {dateTime != null ? <Spacer modifier={Modifier.width(16)} /> : <Spacer modifier={Modifier.weight(1)} />}

      <Text
        text={
          (dateTime != null ? formatDateOnlyWithYear(dateTime.toLocalDate()) : null) ??
          stringResource(R.string.add_date)
        }
        style={UI.typo.nB2.style({
          fontWeight: FontWeight.Bold,
          color: dateTime != null ? UI.colors.pureInverse : Gray,
        })}
      />

      {dateTime != null ? (
        <>
          <Spacer modifier={Modifier.weight(1)} />

          <CircleButtonFilled
            icon={R.drawable.ic_dismiss}
            onClick={() => {
              onSelected(null);
            }}
          />

          <Spacer modifier={Modifier.width(4)} />
        </>
      ) : (
        <Spacer modifier={Modifier.width(32)} />
      )}
    </Row>
  );
});

enum IntervalBorder {
  FROM = 'FROM',
  TO = 'TO',
}

/** NOTE(port): Kotlin receiver `ColumnScope` dropped. */
const LastNPeriod = composable(function LastNPeriod({
  modalScrollState,
  lastNTimeRange,

  onSelected,
}: {
  modalScrollState: ScrollState;
  lastNTimeRange: LastNTimeRange | null;

  onSelected: (lastNTimeRange: LastNTimeRange) => void;
}) {
  const rootView = LocalView.current;
  const coroutineScope = rememberCoroutineScope();

  // NOTE(port): Kotlin's `View.addKeyboardListener` is never removed; the RN listener is removed on dispose.
  const removeKeyboardListener = useRef<(() => void) | null>(null);
  onScreenStart(() => {
    removeKeyboardListener.current?.();
    removeKeyboardListener.current = rootView.addKeyboardListener((keyboardShown) => {
      if (keyboardShown) {
        coroutineScope.launch(
          Effect.gen(function* () {
            yield* Effect.sleep('200 millis');
            yield* modalScrollState.animateScrollTo(modalScrollState.maxValue);
          }),
        );
      }
    });
  });
  DisposableEffect([], () => () => {
    removeKeyboardListener.current?.();
    removeKeyboardListener.current = null;
  });

  return (
    <>
      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.or_in_the_last)}
        style={UI.typo.b1.style({
          color: lastNTimeRange != null ? UI.colors.pureInverse : Gray,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <IntervalPickerRow
        intervalN={lastNTimeRange?.periodN ?? 0}
        intervalType={lastNTimeRange?.periodType ?? IntervalType.WEEK}
        onSetIntervalN={(it) => {
          onSelected(
            lastNTimeRange != null
              ? { ...lastNTimeRange, periodN: it }
              : LastNTimeRange({
                  periodN: it,
                  periodType: IntervalType.WEEK,
                }),
          );
        }}
        onSetIntervalType={(it) => {
          onSelected(
            lastNTimeRange != null
              ? { ...lastNTimeRange, periodType: it }
              : LastNTimeRange({
                  periodN: 1,
                  periodType: it,
                }),
          );
        }}
      />
    </>
  );
});

/** NOTE(port): Kotlin receiver `ColumnScope` dropped. */
const AllTime = composable(function AllTime({
  timeRange,
  onSelected,
}: {
  timeRange: FromToTimeRange | null;
  onSelected: (timeRange: FromToTimeRange | null) => void;
}) {
  const timeProvider = LocalTimeProvider.current;
  const active =
    timeRange != null &&
    timeRange.from == null &&
    timeRange.to != null &&
    nn(timeRange.to).isAfter(timeProvider.utcNow());

  return (
    <>
      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.or_all_time)}
        style={UI.typo.b1.style({
          color: active ? UI.colors.pureInverse : Gray,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <MonthButton
        modifier={Modifier.padding({ start: 32 })}
        selected={active}
        text={active ? stringResource(R.string.unselect_all_time) : stringResource(R.string.select_all_time)}
        onClick={() => {
          onSelected(
            active
              ? null
              : FromToTimeRange({
                  from: null,
                  // `TimeUnit.HOURS.toSeconds(24L)`
                  to: timeProvider.utcNow().plusSeconds(24 * 60 * 60),
                }),
          );
        }}
      />
    </>
  );
});

// @Preview Preview_MonthSelected omitted
// @Preview Preview_FromTo omitted
// @Preview Preview_LastN omitted
