/**
 * Exchange rates (Fresh UI). Logic = Kotlin `ExchangeRatesScreen` / `ExchangeRatesViewModel` 1:1: search by currency,
 * manual overrides (removable) and automatic rates, tap a rate to override it, add a manual rate.
 */
import { useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import type { RateUi } from '@ivy/exchangerates/data/RateUi';
import { ExchangeRatesViewModel } from '@ivy/exchangerates/ExchangeRatesViewModel';
import { RatesEvent } from '@ivy/exchangerates/RatesEvent';
import { AmountSheet } from '@ivy/fern/components';
import {
  EmptyState,
  Fab,
  FText,
  GroupedRow,
  groupPosition,
  Icon,
  IconButton,
  Icons,
  Screen,
  SearchField,
  SectionHeader,
  Tappable,
  TopBar,
  useFern,
  type GroupPosition,
} from '@ivy/fern/ui';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import { AddRateSheet, formatRate, RATE_DECIMALS } from './ExchangeRatesSheets';

type Item =
  | { readonly kind: 'header'; readonly key: string; readonly title: string }
  | {
      readonly kind: 'rate';
      readonly key: string;
      readonly rate: RateUi;
      readonly manual: boolean;
      readonly pos: GroupPosition;
    }
  | { readonly kind: 'hint'; readonly key: string; readonly text: string }
  | { readonly kind: 'empty'; readonly key: string; readonly title: string; readonly message?: string };

function rateItems(rates: readonly RateUi[], manual: boolean): Item[] {
  return rates.map((rate, i) => ({
    kind: 'rate',
    // Kotlin keys nothing; from→to is unique per base currency
    key: `${manual ? 'm' : 'a'}:${rate.from}:${rate.to}:${i}`,
    rate,
    manual,
    pos: groupPosition(i, rates.length),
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

      {/* Kotlin `AmountModal(decimalCountMax = 12)`: rates need far more decimals than money */}
      <AmountSheet
        visible={editOpen}
        onDismiss={() => setEditOpen(false)}
        title={rateToUpdate != null ? `${rateToUpdate.from} → ${rateToUpdate.to}` : undefined}
        subtitle={rateToUpdate != null ? `1 ${rateToUpdate.from} =` : undefined}
        currency={rateToUpdate?.to ?? ''}
        initialAmount={rateToUpdate?.rate ?? null}
        decimals={RATE_DECIMALS}
        requirePositive
        onConfirm={(newRate) => {
          if (rateToUpdate != null) onEvent(RatesEvent.UpdateRate({ rate: rateToUpdate, newRate }));
        }}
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
  pos: GroupPosition;
  onPress: () => void;
  /** manual overrides only */
  onRemove?: () => void;
}): ReactNode {
  const { space } = useFern();
  const rateText = formatRate(rate.rate);
  return (
    <GroupedRow position={pos} dividerInset={space.l}>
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
    </GroupedRow>
  );
}
