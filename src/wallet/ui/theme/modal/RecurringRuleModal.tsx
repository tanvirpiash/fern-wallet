import * as Effect from 'effect/Effect';
import { useRef } from 'react';
import { Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { rememberScrollState, type ScrollState } from '@ivy/compose/foundation/lazy';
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
import { FontWeight, Text, TextAlign } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { IntervalType } from '@ivy/data/model/IntervalType';
import { LocalTimeProvider } from '@ivy/design/api/IvyUI';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import '@ivy/design/utils/Compose';
import type { LocalDate, LocalDateTime } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import type { IvyWalletCtx } from '@ivy/legacy/IvyWalletCtx';
import { ivyWalletCtx } from '@ivy/legacy/IvyComposeApp';
import '@ivy/legacy/utils/ComposeExt';
import { onScreenStart, rememberInteractionSource } from '@ivy/legacy/utils/ComposeExt';
import { closeDay, formatDateWeekDayLong, formatNicely } from '@ivy/legacy/utils/DateExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { asHorizontalBrush, Gradient, GradientIvy, Gray, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IntervalPickerRow } from '@ivy/wallet/ui/theme/components/IntervalPickerRow';
import { IvyCircleButton } from '@ivy/wallet/ui/theme/components/IvyCircleButton';
import { IvyDividerLine } from '@ivy/wallet/ui/theme/components/IvyDivider';
import { IvyModal } from './IvyModal';
import { ModalSet, ModalTitle } from './IvyModalComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface RecurringRuleModalData {
  readonly initialStartDate: LocalDateTime | null;
  readonly initialIntervalN: number | null;
  readonly initialIntervalType: IntervalType | null;
  readonly initialOneTime: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function RecurringRuleModalData(
  p: Omit<RecurringRuleModalData, 'initialOneTime' | 'id'> & { initialOneTime?: boolean; id?: UUID },
): RecurringRuleModalData {
  return { ...p, initialOneTime: p.initialOneTime ?? false, id: p.id ?? UUID.randomUUID() };
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const RecurringRuleModal = overlayComposable(function RecurringRuleModal({
  modal,

  dismiss,
  onRuleChanged,
}: {
  modal: RecurringRuleModalData | null;

  dismiss: () => void;
  onRuleChanged: (
    startDate: LocalDateTime,
    oneTime: boolean,
    intervalN: number | null,
    intervalType: IntervalType | null,
  ) => void;
}) {
  const timeProvider = LocalTimeProvider.current;
  const startDate = remember(() => mutableStateOf(modal?.initialStartDate ?? timeProvider.localNow()), [modal]);
  const oneTime = remember(() => mutableStateOf(modal?.initialOneTime ?? false), [modal]);
  const intervalN = remember(() => mutableStateOf(modal?.initialIntervalN ?? 1), [modal]);
  const intervalType = remember(() => mutableStateOf(modal?.initialIntervalType ?? IntervalType.MONTH), [modal]);

  const modalScrollState = rememberScrollState();

  return (
    <IvyModal
      id={modal?.id ?? null}
      visible={modal != null}
      dismiss={dismiss}
      scrollState={modalScrollState}
      PrimaryAction={() => (
        <ModalSet
          modifier={Modifier.testTag('recurringModalSet')}
          enabled={validate(oneTime.value, intervalN.value, intervalType.value)}
          onClick={() => {
            dismiss();
            onRuleChanged(startDate.value, oneTime.value, intervalN.value, intervalType.value);
          }}
        />
      )}
    >
      <RecurringRuleModalContent
        startDate={startDate.value}
        oneTime={oneTime.value}
        intervalN={intervalN.value}
        intervalType={intervalType.value}
        modalScrollState={modalScrollState}
        onSetStartDate={(it) => {
          startDate.value = it;
        }}
        onSetOneTime={(it) => {
          oneTime.value = it;
        }}
        onSetIntervalN={(it) => {
          intervalN.value = it;
        }}
        onSetIntervalType={(it) => {
          intervalType.value = it;
        }}
      />
    </IvyModal>
  );
});

/** NOTE(port): the Kotlin content lambda, extracted because it uses `onScreenStart` (rules of hooks). */
const RecurringRuleModalContent = composable(function RecurringRuleModalContent({
  startDate,
  oneTime,
  intervalN,
  intervalType,
  modalScrollState,
  onSetStartDate,
  onSetOneTime,
  onSetIntervalN,
  onSetIntervalType,
}: {
  startDate: LocalDateTime;
  oneTime: boolean;
  intervalN: number;
  intervalType: IntervalType;
  modalScrollState: ScrollState;
  onSetStartDate: (startDate: LocalDateTime) => void;
  onSetOneTime: (oneTime: boolean) => void;
  onSetIntervalN: (intervalN: number) => void;
  onSetIntervalType: (intervalType: IntervalType) => void;
}) {
  const rootView = LocalView.current;
  onScreenStart(() => {
    hideKeyboard(rootView);
  });

  return (
    <>
      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle text={stringResource(R.string.plan_for)} />

      <Spacer modifier={Modifier.height(16)} />

      {/* One-time & Multiple Times */}
      <TimesSelector
        oneTime={oneTime}
        onSetOneTime={(it) => {
          onSetOneTime(it);
        }}
      />

      {oneTime ? (
        <OneTime
          date={startDate}
          onDatePicked={(it) => {
            onSetStartDate(it);
          }}
        />
      ) : (
        <MultipleTimes
          startDate={startDate}
          intervalN={intervalN}
          intervalType={intervalType}
          modalScrollState={modalScrollState}
          onSetStartDate={(it) => {
            onSetStartDate(it);
          }}
          onSetIntervalN={(it) => {
            onSetIntervalN(it);
          }}
          onSetIntervalType={(it) => {
            onSetIntervalType(it);
          }}
        />
      )}
    </>
  );
});

function validate(oneTime: boolean, intervalN: number | null, intervalType: IntervalType | null): boolean {
  return oneTime || (intervalN != null && intervalN > 0 && intervalType != null);
}

const TimesSelector = composable(function TimesSelector({
  oneTime,

  onSetOneTime,
}: {
  oneTime: boolean;

  onSetOneTime: (oneTime: boolean) => void;
}) {
  return (
    <Row
      modifier={Modifier.padding({ horizontal: 24 }).fillMaxWidth().background(UI.colors.medium, UI.shapes.r2)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(8)} />

      <TimesSelectorButton
        selected={oneTime}
        label={stringResource(R.string.one_time)}
        onClick={() => {
          onSetOneTime(true);
        }}
      />

      <Spacer modifier={Modifier.width(8)} />

      <TimesSelectorButton
        selected={!oneTime}
        label={stringResource(R.string.multiple_times)}
        onClick={() => {
          onSetOneTime(false);
        }}
      />

      <Spacer modifier={Modifier.width(8)} />
    </Row>
  );
});

/** NOTE(port): Kotlin receiver `RowScope` dropped. */
const TimesSelectorButton = composable(function TimesSelectorButton({
  selected,
  label,
  onClick,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
}) {
  const rFull = UI.shapes.rFull;

  return (
    <Text
      modifier={Modifier.weight(1)
        .clip(UI.shapes.rFull)
        .clickable(() => {
          onClick();
        })
        .padding({ vertical: 8 })
        .thenIf(selected, (m) => m.background(asHorizontalBrush(GradientIvy), rFull))
        .padding({ vertical: 8 })}
      text={label}
      style={UI.typo.b2.style({
        color: selected ? White : Gray,
        fontWeight: FontWeight.ExtraBold,
        textAlign: TextAlign.Center,
      })}
    />
  );
});

const OneTime = composable(function OneTime({
  date,
  onDatePicked,
}: {
  date: LocalDateTime;
  onDatePicked: (date: LocalDateTime) => void;
}) {
  return (
    <>
      <Spacer modifier={Modifier.height(44)} />

      <DateRow
        dateTime={date}
        onDatePicked={(it) => {
          onDatePicked(it);
        }}
      />

      <Spacer modifier={Modifier.height(64)} />
    </>
  );
});

const MultipleTimes = composable(function MultipleTimes({
  startDate,
  intervalN,
  intervalType,

  modalScrollState,

  onSetStartDate,
  onSetIntervalN,
  onSetIntervalType,
}: {
  startDate: LocalDateTime;
  intervalN: number;
  intervalType: IntervalType;

  modalScrollState: ScrollState;

  onSetStartDate: (startDate: LocalDateTime) => void;
  onSetIntervalN: (intervalN: number) => void;
  onSetIntervalType: (intervalType: IntervalType) => void;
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
      <Spacer modifier={Modifier.height(40)} />

      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.starts_on)}
        style={UI.typo.b2.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.ExtraBold,
        })}
      />

      <Spacer modifier={Modifier.height(12)} />

      <DateRow
        dateTime={startDate}
        onDatePicked={(it) => {
          onSetStartDate(it);
        }}
      />

      <Spacer modifier={Modifier.height(32)} />

      <IvyDividerLine modifier={Modifier.padding({ horizontal: 24 })} />

      <Spacer modifier={Modifier.height(32)} />

      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={stringResource(R.string.repeats_every_text)}
        style={UI.typo.b2.style({
          fontWeight: FontWeight.ExtraBold,
          color: UI.colors.pureInverse,
        })}
      />

      <Spacer modifier={Modifier.height(16)} />

      <IntervalPickerRow
        intervalN={intervalN}
        intervalType={intervalType}
        onSetIntervalN={onSetIntervalN}
        onSetIntervalType={onSetIntervalType}
      />

      <Spacer modifier={Modifier.height(48)} />
    </>
  );
});

const DateRow = composable(function DateRow({
  dateTime,
  onDatePicked,
}: {
  dateTime: LocalDateTime;
  onDatePicked: (dateTime: LocalDateTime) => void;
}) {
  const ivyContext = ivyWalletCtx();
  const interactionSource = rememberInteractionSource();

  const date = dateTime.toLocalDate();
  const closeDayText = closeDay(date);

  return (
    <Row modifier={Modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.width(32)} />

      <Column
        modifier={Modifier.clickableNoIndication(interactionSource, () => {
          pickDate(ivyContext, dateTime.toLocalDate(), onDatePicked);
        })}
      >
        <Text
          text={closeDayText ?? formatNicely(date, 'EEEE, dd MMM')}
          style={UI.typo.h2.style({
            fontWeight: FontWeight.Normal,
            color: UI.colors.pureInverse,
          })}
        />

        {closeDayText != null ? (
          <>
            <Spacer modifier={Modifier.height(4)} />

            <Text
              text={formatDateWeekDayLong(date)}
              style={UI.typo.b2.style({
                fontWeight: FontWeight.SemiBold,
                color: Gray,
              })}
            />
          </>
        ) : null}
      </Column>

      <Spacer modifier={Modifier.width(24)} />
      <Spacer modifier={Modifier.weight(1)} />

      <IvyCircleButton
        modifier={Modifier.size(48).testTag('recurring_modal_pick_date')}
        backgroundPadding={4}
        icon={R.drawable.ic_calendar}
        backgroundGradient={Gradient.solid(UI.colors.pureInverse)}
        tint={UI.colors.pure}
        onClick={() => {
          pickDate(ivyContext, dateTime.toLocalDate(), onDatePicked);
        }}
      />

      <Spacer modifier={Modifier.width(32)} />
    </Row>
  );
});

function pickDate(self: IvyWalletCtx, initialDate: LocalDate, onDatePicked: (dateTime: LocalDateTime) => void): void {
  self.datePicker(null, null, initialDate, (it) => {
    onDatePicked(it.atTime(12, 0));
  });
}

// @Preview Preview_oneTime omitted
// @Preview Preview_multipleTimes omitted
