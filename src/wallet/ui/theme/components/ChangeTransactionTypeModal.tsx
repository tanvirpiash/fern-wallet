import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { Text } from '@ivy/compose/material3';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { SolidColor, type ComposeColor } from '@ivy/compose/ui/graphics';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { UUID } from '@ivy/kotlin/UUID';
import { R } from '@ivy/R';
import { asHorizontalBrush, Gradient, GradientGreen, GradientIvy, White } from '@ivy/wallet/ui/theme/IvyColors';
import { IvyModal } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { ModalSet, ModalTitle } from '@ivy/wallet/ui/theme/modal/IvyModalComponents';
import { IvyIcon } from './IvyIcon';

/**
 * Kotlin receiver `BoxWithConstraintsScope.ChangeTransactionTypeModal` dropped.
 * @deprecated Old design system. Use `:ivy-design` and Material3
 */
export const ChangeTransactionTypeModal = overlayComposable(function ChangeTransactionTypeModal({
  title = stringResource(R.string.set_transaction_type),
  visible,
  includeTransferType,
  initialType,
  // NOTE(port): like Kotlin, the default id is a new random UUID on every recomposition.
  id = UUID.randomUUID(),
  dismiss,
  onTransactionTypeChanged,
}: {
  title?: string;
  visible: boolean;
  includeTransferType: boolean;
  initialType: TransactionType;
  id?: UUID;
  dismiss: () => void;
  onTransactionTypeChanged: (type: TransactionType) => void;
}) {
  const transactionType = remember(() => mutableStateOf(initialType), [id]);

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalSet
          onClick={() => {
            save(transactionType.value, onTransactionTypeChanged, dismiss);
          }}
        />
      )}
    >
      <Spacer modifier={Modifier.height(32)} />

      <ModalTitle text={title} />

      <Spacer modifier={Modifier.height(32)} />

      <TransactionTypeButton
        transactionType={TransactionType.INCOME}
        selected={transactionType.value === TransactionType.INCOME}
        selectedGradient={GradientGreen}
        textSelectedColor={White}
        onClick={() => {
          transactionType.value = TransactionType.INCOME;
          save(transactionType.value, onTransactionTypeChanged, dismiss);
        }}
      />

      <Spacer modifier={Modifier.height(12)} />

      <TransactionTypeButton
        transactionType={TransactionType.EXPENSE}
        selected={transactionType.value === TransactionType.EXPENSE}
        selectedGradient={Gradient({ startColor: UI.colors.pureInverse, endColor: UI.colors.gray })}
        textSelectedColor={UI.colors.pure}
        onClick={() => {
          transactionType.value = TransactionType.EXPENSE;
          save(transactionType.value, onTransactionTypeChanged, dismiss);
        }}
      />

      {includeTransferType ? (
        <>
          <Spacer modifier={Modifier.height(12)} />

          <TransactionTypeButton
            transactionType={TransactionType.TRANSFER}
            selected={transactionType.value === TransactionType.TRANSFER}
            selectedGradient={GradientIvy}
            textSelectedColor={White}
            onClick={() => {
              transactionType.value = TransactionType.TRANSFER;
              save(transactionType.value, onTransactionTypeChanged, dismiss);
            }}
          />
        </>
      ) : null}

      <Spacer modifier={Modifier.height(48)} />
    </IvyModal>
  );
});

function save(
  transactionType: TransactionType,
  onTransactionTypeChanged: (type: TransactionType) => void,
  dismiss: () => void,
): void {
  onTransactionTypeChanged(transactionType);
  dismiss();
}

const TransactionTypeButton = composable(function TransactionTypeButton({
  transactionType,
  selected,
  selectedGradient,
  textSelectedColor,
  onClick,
}: {
  transactionType: TransactionType;
  selected: boolean;
  selectedGradient: Gradient;
  textSelectedColor: ComposeColor;
  onClick: () => void;
}) {
  const textColor = selected ? textSelectedColor : UI.colors.pureInverse;

  return (
    <Row
      modifier={Modifier.padding({ horizontal: 16 })
        .fillMaxWidth()
        .clip(UI.shapes.r4)
        .background(selected ? asHorizontalBrush(selectedGradient) : new SolidColor(UI.colors.medium), UI.shapes.r4)
        .clickable(() => {
          onClick();
        })
        .padding({ vertical: 16 })
        .testTag(`modal_type_${transactionType}`)}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(16)} />

      <IvyIcon
        icon={
          transactionType === TransactionType.INCOME
            ? R.drawable.ic_income
            : transactionType === TransactionType.EXPENSE
              ? R.drawable.ic_expense
              : R.drawable.ic_transfer
        }
        tint={textColor}
      />

      <Spacer modifier={Modifier.width(12)} />

      <Text
        text={
          transactionType === TransactionType.INCOME
            ? stringResource(R.string.income)
            : transactionType === TransactionType.EXPENSE
              ? stringResource(R.string.expense)
              : stringResource(R.string.transfer)
        }
        style={UI.typo.b1.style({
          color: textColor,
        })}
      />

      {selected ? (
        <>
          <Spacer modifier={Modifier.weight(1)} />

          <IvyIcon icon={R.drawable.ic_check} tint={textSelectedColor} />

          <Text
            text={stringResource(R.string.selected_text)}
            style={UI.typo.b2.style({
              fontWeight: FontWeight.SemiBold,
              color: textSelectedColor,
            })}
          />

          <Spacer modifier={Modifier.width(24)} />
        </>
      ) : null}
    </Row>
  );
});

// @Preview Preview omitted
