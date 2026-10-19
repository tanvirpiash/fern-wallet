import { Row, Spacer } from '@ivy/compose/foundation/layout';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, overlayComposable, remember } from '@ivy/compose/runtime';
import { FontWeight, Text } from '@ivy/compose/text';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { Modifier } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { UUID } from '@ivy/kotlin/UUID';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { Gray } from '@ivy/wallet/ui/theme/IvyColors';
import { CurrencyPicker } from '@ivy/wallet/ui/theme/components/CurrencyPicker';
import { IvyModal } from './IvyModal';
import { ModalSave, ModalTitle } from './IvyModalComponents';

/**
 * @deprecated Old design system. Use `:ivy-design` and Material3
 * NOTE(port): Kotlin receiver `BoxWithConstraintsScope` dropped.
 */
export const CurrencyModal = overlayComposable(function CurrencyModal({
  title,
  initialCurrency,
  visible,
  dismiss,
  id = UUID.randomUUID(),

  onSetCurrency,
}: {
  title: string;
  initialCurrency: IvyCurrency | null;
  visible: boolean;
  dismiss: () => void;
  id?: UUID;

  onSetCurrency: (currencyCode: string) => void;
}) {
  const currency = remember(() => mutableStateOf(initialCurrency ?? IvyCurrency.getDefault()), [id]);

  return (
    <IvyModal
      id={id}
      visible={visible}
      dismiss={dismiss}
      PrimaryAction={() => (
        <ModalSave
          modifier={Modifier.testTag('set_currency_save')}
          onClick={() => {
            onSetCurrency(currency.value.code);
            dismiss();
          }}
        />
      )}
      includeActionsRowPadding={false}
      scrollState={null}
    >
      <CurrencyModalContent
        title={title}
        currency={currency.value}
        onCurrencyChanged={(it) => {
          currency.value = it;
        }}
      />
    </IvyModal>
  );
});

/** NOTE(port): the Kotlin content lambda, extracted because it `remember`s state (rules of hooks). */
const CurrencyModalContent = composable(function CurrencyModalContent({
  title,
  currency,
  onCurrencyChanged,
}: {
  title: string;
  currency: IvyCurrency;
  onCurrencyChanged: (currency: IvyCurrency) => void;
}) {
  const keyboardVisible = remember(() => mutableStateOf(false));

  return (
    <>
      {!keyboardVisible.value ? (
        <>
          <Spacer modifier={Modifier.height(32)} />

          <Row verticalAlignment={Alignment.CenterVertically}>
            <ModalTitle text={title} />

            <Spacer modifier={Modifier.weight(1)} />

            <Text
              text={stringResource(R.string.supports_crypto)}
              style={UI.typo.c.style({
                fontWeight: FontWeight.ExtraBold,
                color: Gray,
              })}
            />

            <Spacer modifier={Modifier.width(32)} />
          </Row>
        </>
      ) : null}

      <Spacer modifier={Modifier.height(24)} />

      <CurrencyPicker
        modifier={Modifier.weight(1)}
        initialSelectedCurrency={currency}
        includeKeyboardShownInsetSpacer={false}
        lastItemSpacer={120}
        onKeyboardShown={(visible) => {
          keyboardVisible.value = visible;
        }}
        onSelectedCurrencyChanged={(it) => {
          onCurrencyChanged(it);
        }}
      />
    </>
  );
});

// @Preview Preview omitted
