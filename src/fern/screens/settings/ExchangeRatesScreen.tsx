/**
 * Exchange rates (Fresh UI). Logic = Kotlin `ExchangeRatesScreen` / `ExchangeRatesViewModel` 1:1: search by currency,
 * manual overrides (removable) and automatic rates, tap a rate to override it, add a manual rate.
 */
import { useState, type ReactNode } from 'react';
import { FlatList, View, type StyleProp, type ViewStyle } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import type { RateUi } from '@ivy/exchangerates/data/RateUi';
import { ExchangeRatesViewModel } from '@ivy/exchangerates/ExchangeRatesViewModel';
import { RatesEvent } from '@ivy/exchangerates/RatesEvent';
import {
  Divider,
  EmptyState,
  Fab,
  FText,
  Icon,
  IconButton,
  Icons,
  Screen,
  SearchField,
  SectionHeader,
  Tappable,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import { AddRateSheet, formatRate, RateSheet } from './ExchangeRatesSheets';

type Pos = 'single' | 'first' | 'middle' | 'last';

type Item =
  | { readonly kind: 'header'; readonly key: string; readonly title: string }
  | { readonly kind: 'rate'; readonly key: string; readonly rate: RateUi; readonly manual: boolean; readonly pos: Pos }
  | { readonly kind: 'hint'; readonly key: string; readonly text: string }
  | { readonly kind: 'empty'; readonly key: string; readonly title: string; readonly message?: string };

function positionOf(i: number, n: number): Pos {
  if (n === 1) return 'single';
  if (i === 0) return 'first';
  return i === n - 1 ? 'last' : 'middle';
}

function rateItems(rates: readonly RateUi[], manual: boolean): Item[] {
  return rates.map((rate, i) => ({
    kind: 'rate',
    // Kotlin keys nothing; from→to is unique per base currency
    key: `${manual ? 'm' : 'a'}:${rate.from}:${rate.to}:${i}`,
    rate,
    manual,
    pos: positionOf(i, rates.length),
  }));
}

/** NOTE(port): Kotlin `BoxWithConstraintsScope.ExchangeRatesScreen()` — the scope receiver is dropped. */
export const ExchangeRatesScreen = composable(function ExchangeRatesScreen(): ReactNode {
  const viewModel = screenScopedViewModel(ExchangeRatesViewModel);
  const state = viewModel.uiState();
  const nav = navigation();
  const { space } = useFern();
  const [query, setQuery] = useState('');
  const [rateToUpdate, setRateToUpdate] = useState<RateUi | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const onEvent = (e: RatesEvent): void => viewModel.onEvent(e);

  const searching = query.trim() !== '';
  const items: Item[] = [];
  if (searching && state.manual.length === 0 && state.automatic.length === 0) {
    items.push({
      kind: 'empty',
      key: 'empty',
      title: `No rates for “${query.trim()}”`,
      message: 'Try another currency code.',
    });
  } else {
    items.push({ kind: 'header', key: 'h:manual', title: 'Manual (overrides)' });
    if (state.manual.length > 0) items.push(...rateItems(state.manual, true));
    else if (!searching)
      items.push({ kind: 'hint', key: 'hint', text: 'No overrides yet. Tap a rate below to set your own.' });
    items.push({ kind: 'header', key: 'h:auto', title: 'Automatic' });
    if (state.automatic.length > 0) items.push(...rateItems(state.automatic, false));
    else
      items.push({
        kind: 'empty',
        key: 'empty:auto',
        title: searching ? `No automatic rates for “${query.trim()}”` : 'No rates yet',
        message: searching ? undefined : 'Rates for your base currency sync automatically when you are online.',
      });
  }

  const renderItem = ({ item }: { item: Item }): ReactNode => {
    switch (item.kind) {
      case 'header':
        return <SectionHeader title={item.title} />;
      case 'hint':
        return (
          <View style={{ paddingVertical: space.s }}>
            <FText variant="caption" color="textMuted">
              {item.text}
            </FText>
          </View>
        );
      case 'empty':
        return <EmptyState icon={Icons.Coins} title={item.title} message={item.message} />;
      case 'rate':
        return (
          <RateRow
            rate={item.rate}
            pos={item.pos}
            onPress={() => {
              setRateToUpdate(item.rate);
              setEditOpen(true);
            }}
            onRemove={item.manual ? () => onEvent(RatesEvent.RemoveOverride({ rate: item.rate })) : undefined}
          />
        );
    }
  };

  return (
    <Screen
      padded={false}
      topBar={
        <TopBar
          title={stringResource(R.string.exchange_rates)}
          subtitle={state.baseCurrency !== '' ? `Base currency ${state.baseCurrency}` : undefined}
          onBack={() => nav.back()}
          border
        />
      }
      fab={<Fab icon={Icons.Add} label="Add rate" extended onPress={() => setAddOpen(true)} />}
    >
      <FlatList
        data={items}
        keyExtractor={(it) => it.key}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: 120 }}
        ListHeaderComponent={
          <SearchField
            value={query}
            onChangeText={(q) => {
              setQuery(q);
              onEvent(RatesEvent.Search({ query: q }));
            }}
            placeholder="Search currency"
            style={{ marginTop: space.l }}
          />
        }
      />

      <RateSheet
        visible={editOpen}
        onDismiss={() => setEditOpen(false)}
        rate={rateToUpdate}
        onConfirm={(rate, newRate) => onEvent(RatesEvent.UpdateRate({ rate, newRate }))}
      />
      <AddRateSheet
        visible={addOpen}
        onDismiss={() => setAddOpen(false)}
        baseCurrency={state.baseCurrency}
        onAdd={(rate) => onEvent(RatesEvent.AddRate({ rate }))}
      />
    </Screen>
  );
});

// ---------------------------------------------------------------- row

function RateRow({
  rate,
  pos,
  onPress,
  onRemove,
}: {
  rate: RateUi;
  pos: Pos;
  onPress: () => void;
  /** manual overrides only */
  onRemove?: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const top = pos === 'single' || pos === 'first';
  const bottom = pos === 'single' || pos === 'last';
  const shell: StyleProp<ViewStyle> = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: top ? 1 : 0,
    borderBottomWidth: bottom ? 1 : 0,
    borderTopLeftRadius: top ? radius.l : 0,
    borderTopRightRadius: top ? radius.l : 0,
    borderBottomLeftRadius: bottom ? radius.l : 0,
    borderBottomRightRadius: bottom ? radius.l : 0,
    overflow: 'hidden',
  };
  const rateText = formatRate(rate.rate);
  return (
    <View style={shell}>
      {!top && <Divider inset={space.l} />}
      <Tappable
        onPress={onPress}
        scale={false}
        accessibilityLabel={`1 ${rate.from} = ${rateText} ${rate.to}`}
        style={{
          minHeight: 64,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.m,
          paddingLeft: space.l,
          paddingRight: onRemove ? space.xs : space.l,
          paddingVertical: space.m,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <FText variant="bodyStrong">{rate.from}</FText>
            <Icon icon={Icons.ArrowRight} size={14} color="textSubtle" />
            <FText variant="bodyStrong">{rate.to}</FText>
          </View>
          <FText variant="caption" color="textMuted" numberOfLines={1}>
            {`1 ${rate.from} = ${rateText} ${rate.to}`}
          </FText>
        </View>
        <FText variant="amountM" numberOfLines={1} style={{ flexShrink: 1 }}>
          {rateText}
        </FText>
        {onRemove && (
          <IconButton icon={Icons.Close} label={`Remove ${rate.from} → ${rate.to} override`} onPress={onRemove} />
        )}
      </Tappable>
    </View>
  );
}
