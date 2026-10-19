import * as Effect from 'effect/Effect';
import { Fragment, type ReactNode } from 'react';
import { appRuntime } from '@ivy/di/AppRuntime';
import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { LocalView } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, remember, overlayComposable } from '@ivy/compose/runtime';
import { FontWeight, Text, TextAlign } from '@ivy/compose/text';
import { Alignment, Arrangement } from '@ivy/compose/ui/Alignment';
import { CircleShape, type ComposeColor, type Dp, type TextUnit } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { Features } from '@ivy/domain/features/Features';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { toInt } from '@ivy/kotlin/math';
import type { UUID } from '@ivy/kotlin/UUID';
import {
  amountToDouble,
  amountToDoubleOrNull,
  format,
  formatInputAmount,
  formatInt,
  localDecimalSeparator,
} from '@ivy/legacy/utils/AmountFormatting';
import { onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { R } from '@ivy/R';
import { Red } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyIcon } from '@ivy/wallet/ui/theme/components/IvyIcon';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalPositiveButton } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';
import { CalculatorModal } from './CalculatorModal';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const AmountModal = overlayComposable(function AmountModal({
  id,
  visible,
  currency,
  initialAmount,
  dismiss,
  showPlusMinus = false,
  decimalCountMax = 2,
  Header = null,
  amountSpacerTop = 64,
  onAmountChanged,
}: {
  id: UUID;
  visible: boolean;
  currency: string;
  initialAmount: number | null;
  dismiss: () => void;
  showPlusMinus?: boolean;
  decimalCountMax?: number;
  Header?: (() => ReactNode) | null;
  amountSpacerTop?: Dp;
  onAmountChanged: (amount: number) => void;
}) {
  const amount = remember(
    () =>
      mutableStateOf(
        currency.length > 0
          ? ((initialAmount != null && initialAmount !== 0 ? format(initialAmount, currency) : null) ?? '')
          : ((initialAmount != null && initialAmount !== 0 ? format(initialAmount, decimalCountMax) : null) ?? ''),
      ),
    [id],
  );

  const calculatorModalVisible = remember(() => mutableStateOf(false), [id]);

  const rootView = LocalView.current;

  return (
    <>
      <IvyModal
        id={id}
        visible={visible}
        dismiss={dismiss}
        PrimaryAction={() => (
          <>
            <IvyIcon
              modifier={circleButtonModifier({
                size: 52,
                onClick: () => {
                  calculatorModalVisible.value = true;
                },
              })
                .testTag('btn_calculator')
                .padding({ all: 4 })}
              icon={R.drawable.ic_custom_calculator_m}
              tint={UI.colors.pureInverse}
            />

            <Spacer modifier={Modifier.width(16)} />

            <ModalPositiveButton
              text={stringResource(R.string.enter)}
              iconStart={R.drawable.ic_check}
              onClick={() => {
                try {
                  onAmountChanged(amountToDouble(amount.value));
                  dismiss();
                } catch (e) {
                  console.error(e);
                }
              }}
            />
          </>
        )}
        SecondaryActions={() =>
          showPlusMinus ? (
            <Row>
              <Spacer modifier={Modifier.width(24)} />
              <KeypadCircleButton
                text="+/-"
                testTag="plus_minus"
                fontSize={22}
                btnSize={52}
                onClick={() => {
                  if (amount.value.charAt(0) === '-') {
                    amount.value = amount.value.slice(1);
                  } else if (amount.value.length > 0) {
                    amount.value = `-${amount.value}`;
                  }
                }}
              />
            </Row>
          ) : null
        }
      >
        {Header?.()}

        <Spacer modifier={Modifier.height(amountSpacerTop)} />

        {/* NOTE(port): `onScreenStart` inside the modal content runs when the content enters composition. */}
        <OnScreenStart
          start={() => {
            hideKeyboard(rootView);
          }}
        />

        <AmountCurrency amount={amount.value} currency={currency} />

        <Spacer modifier={Modifier.height(10)} />

        <AmountInput
          currency={currency}
          decimalCountMax={decimalCountMax}
          amount={amount.value}
          setAmount={(it) => {
            amount.value = it;
          }}
        />

        <Spacer modifier={Modifier.height(24)} />
      </IvyModal>

      <CalculatorModal
        visible={calculatorModalVisible.value}
        initialAmount={amountToDoubleOrNull(amount.value)}
        currency={currency}
        dismiss={() => {
          calculatorModalVisible.value = false;
        }}
        onCalculation={(it) => {
          amount.value = currency.length > 0 ? format(it, currency) : format(it, decimalCountMax);
        }}
      />
    </>
  );
});

/** NOTE(port): hosts `onScreenStart { }` called from a modal content lambda (rules of hooks). */
const OnScreenStart = composable(function OnScreenStart({ start }: { start: () => void }) {
  onScreenStart(start);
  return null;
});

export const AmountCurrency = composable(function AmountCurrency({
  amount,
  currency,
}: {
  amount: string;
  currency: string;
}) {
  return (
    <Row modifier={Modifier.fillMaxWidth()} verticalAlignment={Alignment.CenterVertically}>
      <Spacer modifier={Modifier.weight(1)} />

      <Text
        text={isBlank(amount) ? '0' : amount}
        style={UI.typo.nH2.style({
          fontWeight: FontWeight.Bold,
          color: UI.colors.pureInverse,
        })}
      />
      <Spacer modifier={Modifier.width(4)} />
      <Text
        text={currency}
        style={UI.typo.nH2.style({
          fontWeight: FontWeight.Normal,
          color: UI.colors.pureInverse,
        })}
      />

      <Spacer modifier={Modifier.weight(1)} />
    </Row>
  );
});

export const AmountInput = composable(function AmountInput({
  currency,
  amount,
  decimalCountMax = 2,
  setAmount,
}: {
  currency: string;
  amount: string;
  decimalCountMax?: number;
  setAmount: (amount: string) => void;
}) {
  const firstInput = remember(() => mutableStateOf(true));

  return (
    <AmountKeyboard
      horizontalPadding={40}
      forCalculator={false}
      onNumberPressed={(it) => {
        if (firstInput.value) {
          setAmount(it);
          firstInput.value = false;
        } else {
          const formattedAmount = formatInputAmount(currency, amount, it, decimalCountMax);
          if (formattedAmount != null) {
            setAmount(formattedAmount);
          }
        }
      }}
      onDecimalPoint={() => {
        if (firstInput.value) {
          setAmount(`0${localDecimalSeparator()}`);
          firstInput.value = false;
        } else {
          const newlyEnteredString =
            amount.length === 0 ? `0${localDecimalSeparator()}` : `${amount}${localDecimalSeparator()}`;
          if (amountToDoubleOrNull(newlyEnteredString) != null) {
            setAmount(newlyEnteredString);
          }
        }
      }}
      onBackspace={() => {
        if (firstInput.value) {
          setAmount('');
          firstInput.value = false;
        } else {
          if (amount.length > 0) {
            const formattedNumber = formatNumber(amount.slice(0, -1));
            setAmount(formattedNumber ?? '');
          }
        }
      }}
    />
  );
});

function formatNumber(number: string): string | null {
  const decimalPartString = number.split(localDecimalSeparator())[1] ?? null;
  const newDecimalCount = decimalPartString?.length ?? 0;

  const amountDouble = amountToDoubleOrNull(number);

  if (newDecimalCount <= 2 && amountDouble != null) {
    const intPart = toInt(Math.trunc(amountDouble));
    const decimalFormatted = decimalPartString != null ? `${localDecimalSeparator()}${decimalPartString}` : '';

    return formatInt(intPart) + decimalFormatted;
  }

  return null;
}

export const AmountKeyboard = composable(function AmountKeyboard({
  forCalculator,
  onNumberPressed,
  onDecimalPoint,
  horizontalPadding = 0,
  ZeroRow = null,
  FirstRowExtra = null,
  SecondRowExtra = null,
  ThirdRowExtra = null,
  FourthRowExtra = null,
  onBackspace,
}: {
  forCalculator: boolean;
  onNumberPressed: (value: string) => void;
  onDecimalPoint: () => void;
  horizontalPadding?: Dp;
  ZeroRow?: (() => ReactNode) | null;
  FirstRowExtra?: (() => ReactNode) | null;
  SecondRowExtra?: (() => ReactNode) | null;
  ThirdRowExtra?: (() => ReactNode) | null;
  FourthRowExtra?: (() => ReactNode) | null;
  onBackspace: () => void;
}) {
  /**
   * Retrieve `features` via EntryPointAccessors. `isStandardLayout` is stable and
   * only changes via settings, so there isn't unnecessary recompositions.
   * `isStandardLayout` doesn't change while the keyboard is shown.
   * `AmountKeyboard` is self-contained, making it easy to reuse without passing parameters.
   * Layout changes are rare, so recomposition has minimal impact on performance.
   **/

  // NOTE(port): `EntryPointAccessors.fromApplication(context, FeaturesEntryPoint).getFeatures()` -> the
  // `Features` singleton resolved from the app runtime.
  const features = remember(() => appRuntime().runSync(Effect.service(Features.Tag)));
  const isStandardLayout = features.standardKeypadLayout.asEnabledState();

  // Decide the order of the numbers based on the keypad layout
  const countButtonValues = isStandardLayout
    ? [
        ['1', '2', '3'],
        ['4', '5', '6'],
        ['7', '8', '9'],
      ]
    : // Calculator like numeric keypad layout
      [
        ['7', '8', '9'],
        ['4', '5', '6'],
        ['1', '2', '3'],
      ];

  return (
    <>
      {ZeroRow != null ? (
        <>
          <Row
            modifier={Modifier.fillMaxWidth().padding({ horizontal: horizontalPadding })}
            verticalAlignment={Alignment.CenterVertically}
            horizontalArrangement={Arrangement.SpaceEvenly}
          >
            {ZeroRow()}
          </Row>

          <Spacer modifier={Modifier.height(8)} />
        </>
      ) : null}

      {/* Loop through the rows to create CircleNumberButtons */}
      {countButtonValues.map((rowNumbers, rowIndex) => (
        <Fragment key={rowIndex}>
          <Row
            modifier={Modifier.fillMaxWidth().padding({ horizontal: horizontalPadding })}
            verticalAlignment={Alignment.CenterVertically}
            horizontalArrangement={Arrangement.SpaceEvenly}
          >
            {rowNumbers.map((num) => (
              <CircleNumberButton
                key={num}
                forCalculator={forCalculator}
                value={num}
                onNumberPressed={onNumberPressed}
              />
            ))}

            {rowIndex === 0
              ? FirstRowExtra?.()
              : rowIndex === 1
                ? SecondRowExtra?.()
                : rowIndex === 2
                  ? ThirdRowExtra?.()
                  : null}
          </Row>

          <Spacer modifier={Modifier.height(8)} />
        </Fragment>
      ))}

      <Row
        modifier={Modifier.fillMaxWidth().padding({ horizontal: horizontalPadding })}
        verticalAlignment={Alignment.CenterVertically}
        horizontalArrangement={Arrangement.SpaceEvenly}
      >
        <KeypadCircleButton
          text={localDecimalSeparator()}
          testTag={forCalculator ? 'calc_key_decimal_separator' : 'key_decimal_separator'}
          onClick={() => {
            onDecimalPoint();
          }}
        />

        <CircleNumberButton forCalculator={forCalculator} value="0" onNumberPressed={onNumberPressed} />

        <IvyIcon
          modifier={circleButtonModifier({ onClick: onBackspace }).padding({ all: 24 }).testTag('key_del')}
          icon={R.drawable.ic_backspace}
          tint={Red}
        />

        {FourthRowExtra?.()}
      </Row>
    </>
  );
});

export const CircleNumberButton = composable(function CircleNumberButton({
  forCalculator,
  value,
  onNumberPressed,
}: {
  forCalculator: boolean;
  value: string;
  onNumberPressed: (value: string) => void;
}) {
  return (
    <KeypadCircleButton
      text={value}
      testTag={forCalculator ? `calc_key_${value}` : `key_${value}`}
      onClick={() => {
        onNumberPressed(value);
      }}
    />
  );
});

export const KeypadCircleButton = composable(function KeypadCircleButton({
  text,
  testTag,
  textColor = UI.colors.pureInverse,
  fontSize = 32,
  btnSize = 80,
  onClick,
}: {
  text: string;
  testTag: string;
  textColor?: ComposeColor;
  fontSize?: TextUnit;
  btnSize?: Dp;
  onClick: () => void;
}) {
  return (
    <Text
      modifier={circleButtonModifier({ size: btnSize, onClick }).testTag(testTag)}
      text={text}
      fontSize={fontSize}
      style={UI.typo.nH2
        .style({
          color: textColor,
          fontWeight: FontWeight.Bold,
        })
        .copy({
          textAlign: TextAlign.Center,
        })}
    />
  );
});

function circleButtonModifier({ size = 80, onClick }: { size?: Dp; onClick: () => void }): ModifierImpl {
  return Modifier.size(size)
    .clip(CircleShape)
    .clickable({ onClick })
    .background(UI.colors.pure, UI.shapes.rFull)
    .border(2, UI.colors.medium, UI.shapes.rFull)
    .wrapContentHeight();
}

// @Preview Preview omitted
