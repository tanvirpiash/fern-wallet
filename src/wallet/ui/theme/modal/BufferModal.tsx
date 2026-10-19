import { Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import { UUID } from '@ivy/kotlin/UUID';
import { R } from '@ivy/R';
import { BufferBattery } from '@ivy/wallet/ui/theme/components/BufferBattery';
import { AmountModal } from '@ivy/wallet/ui/theme/modal/edit/AmountModal';
import { IvyModal } from './IvyModal';
import { ModalSave } from './IvyModalComponents';
import { ModalAmountSection } from './IvyModalDomainComponents';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface BufferModalData {
  readonly balance: number;
  readonly buffer: number;
  readonly currency: string;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function BufferModalData(p: Omit<BufferModalData, 'id'> & { id?: UUID }): BufferModalData {
  return { ...p, id: p.id ?? UUID.randomUUID() };
}

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const BufferModal = overlayComposable(function BufferModal({
  modal,
  dismiss,
  onBufferChanged,
}: {
  modal: BufferModalData | null;
  dismiss: () => void;
  onBufferChanged: (buffer: number) => void;
}) {
  const newBufferAmount = remember(() => mutableStateOf(modal?.buffer ?? 0.0), [modal]);

  const amountModalVisible = remember(() => mutableStateOf(false));

  const amountModalId = remember(() => UUID.randomUUID(), [modal, newBufferAmount.value]);

  return (
    <>
      <IvyModal
        id={modal?.id ?? null}
        visible={modal != null}
        dismiss={dismiss}
        PrimaryAction={() => (
          <ModalSave
            onClick={() => {
              onBufferChanged(newBufferAmount.value);
              dismiss();
            }}
          />
        )}
      >
        <Spacer modifier={Modifier.height(16)} />

        <BufferBattery
          modifier={Modifier.padding({ horizontal: 16 })}
          buffer={newBufferAmount.value}
          balance={modal?.balance ?? 0.0}
          currency={modal?.currency ?? ''}
          backgroundNotFilled={UI.colors.medium}
        />

        <Spacer modifier={Modifier.height(24)} />

        <ModalAmountSection
          label={stringResource(R.string.edit_savings_goal)}
          currency={modal?.currency ?? ''}
          amount={newBufferAmount.value}
          showAmountModal={() => {
            amountModalVisible.value = true;
          }}
        />
      </IvyModal>

      <AmountModal
        id={amountModalId}
        visible={amountModalVisible.value}
        currency={modal?.currency ?? ''}
        initialAmount={newBufferAmount.value}
        dismiss={() => {
          amountModalVisible.value = false;
        }}
        onAmountChanged={(it) => {
          newBufferAmount.value = it;
        }}
      />
    </>
  );
});
