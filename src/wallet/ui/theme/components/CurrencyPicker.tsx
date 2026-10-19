import { useRef } from 'react';
import { animateDpAsState, tween } from '@ivy/compose/animation';
import { Box, Column, Row, Spacer } from '@ivy/compose/foundation/layout';
import { LazyColumn, LazyListState } from '@ivy/compose/foundation/lazy';
import { Text } from '@ivy/compose/material3';
import { LocalView, type Density } from '@ivy/compose/platform';
import { stringResource } from '@ivy/compose/resources';
import { composable, mutableStateOf, remember } from '@ivy/compose/runtime';
import { FontWeight, TextAlign } from '@ivy/compose/text';
import {
  BasicTextField,
  FocusRequester,
  ImeAction,
  KeyboardActions,
  KeyboardCapitalization,
  KeyboardOptions,
  KeyboardType,
  TextFieldValue,
} from '@ivy/compose/textinput';
import { Alignment } from '@ivy/compose/ui/Alignment';
import { SolidColor, type Dp } from '@ivy/compose/ui/graphics';
import { Modifier, type ModifierImpl } from '@ivy/compose/ui/Modifier';
import { UI } from '@ivy/design/l0_system/IvyTheme';
import '@ivy/design/l0_system/TypographyExt';
import { first, sortedBy, take } from '@ivy/kotlin/collections';
import { kEquals } from '@ivy/kotlin/equals';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { densityScope, keyboardOnlyWindowInsets, onScreenStart } from '@ivy/legacy/utils/ComposeExt';
import { hideKeyboard } from '@ivy/legacy/utils/UIExt';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { asHorizontalBrush, GradientGreen, GradientIvy, Ivy, White } from '@ivy/wallet/ui/theme/IvyColors';
import { DURATION_MODAL_ANIM } from '@ivy/wallet/ui/theme/modal/IvyModal';
import { IvyIcon } from './IvyIcon';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export const CurrencyPicker = composable(function CurrencyPicker({
  modifier = Modifier,
  initialSelectedCurrency,
  preselectedCurrency = IvyCurrency.getDefault(),

  includeKeyboardShownInsetSpacer,
  lastItemSpacer = 0,

  onKeyboardShown = () => {},

  onSelectedCurrencyChanged,
}: {
  modifier?: ModifierImpl;
  initialSelectedCurrency: IvyCurrency | null;
  preselectedCurrency?: IvyCurrency;

  includeKeyboardShownInsetSpacer: boolean;
  lastItemSpacer?: Dp;

  onKeyboardShown?: (keyboardVisible: boolean) => void;

  onSelectedCurrencyChanged: (currency: IvyCurrency) => void;
}) {
  const rootView = LocalView.current;
  const keyboardShown = remember(() => mutableStateOf(false));

  // NOTE(port): `View.addKeyboardListener` reports the initial state, then changes; the RN listener (on
  // `LocalView`) reports changes only, so the initial state is reported here and the listener is removed
  // when the screen ends (it would leak otherwise).
  const removeKeyboardListener = useRef<(() => void) | null>(null);
  onScreenStart(
    () => {
      const initial = rootView.keyboardHeight() > 0;
      keyboardShown.value = initial;
      onKeyboardShown(initial);
      removeKeyboardListener.current = rootView.addKeyboardListener((it) => {
        keyboardShown.value = it;
        onKeyboardShown(it);
      });
    },
    () => {
      removeKeyboardListener.current?.();
      removeKeyboardListener.current = null;
    },
  );

  // NOTE(port): `keyboardOnlyWindowInsets()` hoisted out of the conditional (rules of hooks).
  const keyboardOnlyInsets = keyboardOnlyWindowInsets();
  const keyboardShownInsetDp = animateDpAsState(
    densityScope((density: Density) => (keyboardShown.value ? density.toDp(keyboardOnlyInsets.bottom) : 0)),
    { animationSpec: tween(DURATION_MODAL_ANIM) },
  ).value;

  // NOTE(port): hoisted from inside the Column content (rules of hooks).
  const preselected = remember(() => mutableStateOf(initialSelectedCurrency == null));
  const selectedCurrency = remember(() => mutableStateOf(initialSelectedCurrency ?? preselectedCurrency));

  const searchTextFieldValue = remember(() => mutableStateOf(new TextFieldValue('')));

  return (
    <Column modifier={modifier}>
      {!keyboardShown.value ? (
        <>
          <SelectedCurrencyCard currency={selectedCurrency.value} preselected={preselected.value} />

          <Spacer modifier={Modifier.height(20)} />
        </>
      ) : null}

      <SearchInput
        searchTextFieldValue={searchTextFieldValue.value}
        onSetSearchTextFieldValue={(it) => {
          searchTextFieldValue.value = it;
        }}
      />

      <Spacer modifier={Modifier.height(20)} />

      <CurrencyList
        searchQueryLowercase={searchTextFieldValue.value.text.toLocaleLowerCase()}
        selectedCurrency={selectedCurrency.value}
        lastItemSpacer={includeKeyboardShownInsetSpacer ? keyboardShownInsetDp + lastItemSpacer : lastItemSpacer}
        onCurrencySelected={(it) => {
          preselected.value = false;
          selectedCurrency.value = it;
          onSelectedCurrencyChanged(it);
        }}
      />
    </Column>
  );
});

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
const SearchInput = composable(function SearchInput({
  searchTextFieldValue,
  onSetSearchTextFieldValue,
}: {
  searchTextFieldValue: TextFieldValue;
  onSetSearchTextFieldValue: (value: TextFieldValue) => void;
}) {
  const inputFocus = new FocusRequester();

  const view = LocalView.current;
  return (
    <Row
      modifier={Modifier.fillMaxWidth()
        .padding({ horizontal: 16 })
        .clip(UI.shapes.rFull)
        .border(2, UI.colors.mediumInverse, UI.shapes.rFull)
        .clickable(() => {
          inputFocus.requestFocus();
        })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(16)} />

      <IvyIcon modifier={Modifier.padding({ vertical: 8 })} icon={R.drawable.ic_search} />

      <Spacer modifier={Modifier.width(8)} />

      <Box contentAlignment={Alignment.CenterStart}>
        {searchTextFieldValue.text.length === 0 ? (
          // Hint
          <Text
            text={stringResource(R.string.search_currency)}
            style={UI.typo.c.style({
              fontWeight: FontWeight.Bold,
            })}
          />
        ) : null}

        <BasicTextField
          modifier={Modifier.fillMaxWidth()
            .padding({ vertical: 16 })
            .focusRequester(inputFocus)
            .testTag('search_input')}
          value={searchTextFieldValue}
          onValueChange={(it: TextFieldValue) => {
            onSetSearchTextFieldValue(it.copy({ text: it.text.trim() }));
          }}
          textStyle={UI.typo.b2.style({
            fontWeight: FontWeight.Bold,
            textAlign: TextAlign.Start,
          })}
          singleLine={true}
          cursorBrush={new SolidColor(UI.colors.pureInverse)}
          keyboardActions={KeyboardActions({
            onDone: () => {
              hideKeyboard(view);
            },
          })}
          keyboardOptions={KeyboardOptions({
            capitalization: KeyboardCapitalization.Words,
            imeAction: ImeAction.Done,
            keyboardType: KeyboardType.Text,
          })}
        />
      </Box>
    </Row>
  );
});

const SelectedCurrencyCard = composable(function SelectedCurrencyCard({
  currency,
  preselected,
}: {
  currency: IvyCurrency;
  preselected: boolean;
}) {
  return (
    <Row
      modifier={Modifier.padding({ horizontal: 16 })
        .fillMaxWidth()
        .clip(UI.shapes.r3)
        .background(asHorizontalBrush(preselected ? GradientGreen : GradientIvy), UI.shapes.r3)
        .padding({ vertical: 20 })}
      verticalAlignment={Alignment.CenterVertically}
    >
      <Spacer modifier={Modifier.width(24)} />

      <Column>
        <Text
          text={currency.name}
          style={UI.typo.b2.style({
            color: White,
            fontWeight: FontWeight.SemiBold,
          })}
        />

        <Spacer modifier={Modifier.height(4)} />

        <Text
          text={currency.code}
          style={UI.typo.b1.style({
            color: White,
            fontWeight: FontWeight.ExtraBold,
          })}
        />
      </Column>

      <Spacer modifier={Modifier.weight(1)} />

      <IvyIcon icon={R.drawable.ic_check} tint={White} />

      <Text
        text={preselected ? stringResource(R.string.pre_selected) : stringResource(R.string.selected_text)}
        style={UI.typo.b2.style({
          color: White,
          fontWeight: FontWeight.SemiBold,
        })}
      />

      <Spacer modifier={Modifier.width(32)} />
    </Row>
  );
});

const CurrencyList = composable(function CurrencyList({
  searchQueryLowercase,
  selectedCurrency,
  lastItemSpacer,
  onCurrencySelected,
}: {
  searchQueryLowercase: string;
  selectedCurrency: IvyCurrency;
  lastItemSpacer: Dp;
  onCurrencySelected: (currency: IvyCurrency) => void;
}) {
  const currencies = sortedBy(
    sortedBy(
      IvyCurrency.getAvailable().filter(
        (it) =>
          isBlank(searchQueryLowercase) ||
          toLowerCaseLocal(it.code).startsWith(searchQueryLowercase) ||
          toLowerCaseLocal(it.name).startsWith(searchQueryLowercase),
      ),
      (it) => it.code,
    ),
    (it) => it.isCrypto,
  );

  const currenciesWithLetters: (IvyCurrency | LetterDivider)[] = [];

  let lastFirstLetter: string | null = null;
  for (const currency of currencies) {
    const firstLetter = currency.isCrypto ? stringResource(R.string.crypto) : first(Array.from(currency.code));
    if (firstLetter !== lastFirstLetter) {
      currenciesWithLetters.push(LetterDivider({ letter: firstLetter }));
      lastFirstLetter = firstLetter;
    }

    currenciesWithLetters.push(currency);
  }

  const listState = remember(() => new LazyListState(0, 0), [searchQueryLowercase, selectedCurrency]);

  return (
    <LazyColumn state={listState}>
      {(scope) => {
        scope.itemsIndexed(currenciesWithLetters, (index, item) =>
          isLetterDivider(item) ? (
            <LetterDividerItem spacerTop={index === 0 ? 12 : 32} letterDivider={item} />
          ) : (
            <CurrencyItemCard
              currency={item}
              selected={kEquals(item, selectedCurrency)}
              onClick={() => {
                onCurrencySelected(item);
              }}
            />
          ),
        );

        if (lastItemSpacer > 0) {
          scope.item(() => <Spacer modifier={Modifier.height(lastItemSpacer)} />);
        }
      }}
    </LazyColumn>
  );
});

const CurrencyItemCard = composable(function CurrencyItemCard({
  currency,
  selected,

  onClick,
}: {
  currency: IvyCurrency;
  selected: boolean;

  onClick: () => void;
}) {
  return (
    <>
      <Spacer modifier={Modifier.height(12)} />

      <Row
        modifier={Modifier.padding({ horizontal: 16 })
          .fillMaxWidth()
          .clip(UI.shapes.r4)
          .background(selected ? Ivy : UI.colors.medium, UI.shapes.r4)
          .clickable(() => {
            onClick();
          })
          .padding({ vertical: 20 })}
        verticalAlignment={Alignment.CenterVertically}
      >
        <Spacer modifier={Modifier.width(24)} />

        <Text
          text={currency.code}
          style={UI.typo.b1.style({
            color: selected ? White : UI.colors.pureInverse,
            fontWeight: FontWeight.ExtraBold,
          })}
        />

        <Spacer modifier={Modifier.weight(1)} />

        <Text
          text={take(Array.from(currency.name), 20).join('')}
          style={UI.typo.b2.style({
            color: selected ? White : UI.colors.pureInverse,
            fontWeight: FontWeight.SemiBold,
          })}
        />

        <Spacer modifier={Modifier.width(32)} />
      </Row>
    </>
  );
});

const LetterDividerItem = composable(function LetterDividerItem({
  spacerTop,
  letterDivider,
}: {
  spacerTop: Dp;
  letterDivider: LetterDivider;
}) {
  return (
    <>
      {spacerTop > 0 ? <Spacer modifier={Modifier.height(spacerTop)} /> : null}

      <Text
        modifier={Modifier.padding({ start: 32 })}
        text={letterDivider.letter}
        style={UI.typo.c.style({
          color: UI.colors.pureInverse,
          fontWeight: FontWeight.SemiBold,
        })}
      />

      <Spacer modifier={Modifier.height(6)} />
    </>
  );
});

// @Preview Preview omitted

interface LetterDivider {
  readonly _tag: 'LetterDivider';
  readonly letter: string;
}

function LetterDivider(p: { letter: string }): LetterDivider {
  return { _tag: 'LetterDivider', ...p };
}

/** `is LetterDivider` */
function isLetterDivider(item: IvyCurrency | LetterDivider): item is LetterDivider {
  return (item as Partial<LetterDivider>)._tag === 'LetterDivider';
}
