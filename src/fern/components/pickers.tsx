/**
 * Pickers (all `Sheet`s; tapping an option selects it and closes the sheet):
 * - `CurrencyPicker` (+ embeddable `CurrencyList` for full-screen use, e.g. onboarding)
 * - `IconPicker` (the app's custom item icons) and `ColorPicker` (+ inline `ColorSwatches` for forms)
 * - `AccountPicker`, `CategoryPicker` (list + "add new")
 *
 * Functional reference: Kotlin `CurrencyModal`/`CurrencyPicker`, `ChooseIconModal`, `IvyColorPicker`,
 * EditTransaction `ChooseAccount`/`ChooseCategoryModal`.
 */
import { useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, ScrollView, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import type { Category } from '@ivy/data/model/Category';
import {
  argbToHex,
  Button,
  Divider,
  EmptyState,
  Icon,
  Icons,
  ItemIcon,
  ListRow,
  onColor,
  SearchField,
  SectionHeader,
  Sheet,
  Tappable,
  useFern,
} from '@ivy/fern/ui';
import { isBlank } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import { IvyCurrency } from '@ivy/wallet/domain/data/IvyCurrency';
import { AccountRow } from './accounts';
import { CategoryRow } from './categories';
import { COLOR_SECTIONS, sameArgb } from './data/colors';
import { ICON_SECTIONS } from './data/icons';
import { accountInfo, type AnyAccount } from './internal';

/** Picker sheets with long lists get a fixed body height so they don't jump while filtering. */
function useListHeight(fraction = 0.62): number {
  const { height } = useWindowDimensions();
  return Math.round(height * fraction);
}

// ---------------------------------------------------------------- currency

type CurrencyItem =
  | { readonly kind: 'letter'; readonly key: string; readonly letter: string }
  | { readonly kind: 'currency'; readonly key: string; readonly currency: IvyCurrency };

/** Kotlin `CurrencyList`: filter by code/name prefix, sort by code, crypto last, letter dividers. */
function currencyItems(all: readonly IvyCurrency[], query: string): CurrencyItem[] {
  const q = toLowerCaseLocal(query.trim());
  const filtered = all
    .filter((it) => isBlank(q) || toLowerCaseLocal(it.code).startsWith(q) || toLowerCaseLocal(it.name).startsWith(q))
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
    .sort((a, b) => Number(a.isCrypto) - Number(b.isCrypto));
  const out: CurrencyItem[] = [];
  let last: string | null = null;
  for (const c of filtered) {
    const letter = c.isCrypto ? stringResource(R.string.crypto) : (Array.from(c.code)[0] ?? '');
    if (letter !== last) {
      out.push({ kind: 'letter', key: `l:${letter}`, letter });
      last = letter;
    }
    out.push({ kind: 'currency', key: `c:${c.code}:${String(c.isCrypto)}`, currency: c });
  }
  return out;
}

export interface CurrencyListProps {
  /** selected currency code */
  selected: string | null;
  onSelect: (code: string, currency: IvyCurrency) => void;
  /** show the search field (default true) */
  searchable?: boolean;
  ListHeaderComponent?: ReactElement;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/** Searchable currency list (FlatList). Give it a bounded height (`flex: 1` in a screen). */
export function CurrencyList({
  selected,
  onSelect,
  searchable = true,
  ListHeaderComponent,
  style,
  contentContainerStyle,
}: CurrencyListProps): ReactNode {
  const { space } = useFern();
  const [query, setQuery] = useState('');
  const all = useMemo(() => IvyCurrency.getAvailable(), []);
  const items = useMemo(() => currencyItems(all, query), [all, query]);
  return (
    <View style={[{ flex: 1, gap: space.s }, style]}>
      {searchable && (
        <SearchField value={query} onChangeText={setQuery} placeholder={stringResource(R.string.search_currency)} />
      )}
      <FlatList
        data={items}
        keyExtractor={(it) => it.key}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={ListHeaderComponent}
        contentContainerStyle={contentContainerStyle}
        initialNumToRender={20}
        renderItem={({ item }) =>
          item.kind === 'letter' ? (
            <SectionHeader title={item.letter} style={{ paddingTop: space.m, paddingBottom: 0, minHeight: 32 }} />
          ) : (
            <ListRow
              title={item.currency.code}
              subtitle={item.currency.name}
              trailing={
                item.currency.code === selected ? <Icon icon={Icons.Check} size={20} color="primary" /> : undefined
              }
              onPress={() => onSelect(item.currency.code, item.currency)}
              style={{ paddingHorizontal: space.s, minHeight: 56, paddingVertical: space.s }}
            />
          )
        }
        ListEmptyComponent={
          <EmptyState
            icon={Icons.Search}
            title={`No currency matches “${query}”`}
            style={{ paddingVertical: space.xxl }}
          />
        }
      />
    </View>
  );
}

export interface CurrencyPickerProps {
  visible: boolean;
  onDismiss: () => void;
  /** selected currency code */
  selected: string | null;
  /** picked; the sheet closes itself */
  onSelect: (code: string, currency: IvyCurrency) => void;
  /** default `R.string.choose_currency` */
  title?: string;
}

/** Currency picker sheet (fiat + crypto, searchable). */
export function CurrencyPicker({ visible, onDismiss, selected, onSelect, title }: CurrencyPickerProps): ReactNode {
  const height = useListHeight();
  return (
    <Sheet
      visible={visible}
      onDismiss={onDismiss}
      title={title ?? stringResource(R.string.choose_currency)}
      subtitle={stringResource(R.string.supports_crypto)}
      scroll={false}
    >
      <View style={{ height }}>
        <CurrencyList
          selected={selected}
          onSelect={(code, c) => {
            onSelect(code, c);
            onDismiss();
          }}
        />
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------- icons

const ICONS_PER_ROW = 5;

type IconItem =
  | { readonly kind: 'title'; readonly key: string; readonly title: string }
  | { readonly kind: 'row'; readonly key: string; readonly icons: readonly string[] };

const ICON_ITEMS: readonly IconItem[] = ICON_SECTIONS.flatMap((s) => {
  const rows: IconItem[] = [{ kind: 'title', key: `t:${s.title}`, title: s.title }];
  for (let i = 0; i < s.icons.length; i += ICONS_PER_ROW) {
    rows.push({ kind: 'row', key: `r:${s.title}:${i}`, icons: s.icons.slice(i, i + ICONS_PER_ROW) });
  }
  return rows;
});

/** `#RRGGBB` → opaque ARGB int (so `ItemIcon` can draw neutral tiles). */
function hexToArgb(hex: string): number {
  return parseInt(`FF${hex.slice(1, 7)}`, 16) | 0;
}

export interface IconPickerProps {
  visible: boolean;
  onDismiss: () => void;
  /** selected icon name (`Account.icon`, `Category.icon?.id`) */
  selected: string | null;
  /** the item's color (ARGB) — the selected tile is drawn in it */
  color: number | null;
  /** picked; the sheet closes itself */
  onSelect: (icon: string) => void;
}

/** Grid of the app's custom item icons, grouped like the Kotlin picker. */
export function IconPicker({ visible, onDismiss, selected, color, onSelect }: IconPickerProps): ReactNode {
  const { colors, radius, space } = useFern();
  const height = useListHeight(0.7);
  const neutral = hexToArgb(colors.surfaceAlt);
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={stringResource(R.string.choose_icon)} scroll={false}>
      <FlatList
        style={{ height }}
        data={ICON_ITEMS}
        keyExtractor={(it) => it.key}
        initialNumToRender={12}
        renderItem={({ item }) =>
          item.kind === 'title' ? (
            <SectionHeader title={item.title} style={{ paddingTop: space.m, minHeight: 32 }} />
          ) : (
            <View style={{ flexDirection: 'row', gap: space.s, marginBottom: space.s }}>
              {item.icons.map((name) => {
                const on = name === selected;
                return (
                  <Tappable
                    key={name}
                    onPress={() => {
                      onSelect(name);
                      onDismiss();
                    }}
                    accessibilityLabel={name}
                    accessibilityState={{ selected: on }}
                    style={{
                      flex: 1,
                      aspectRatio: 1,
                      maxWidth: 72,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: radius.m,
                      borderWidth: 2,
                      borderColor: on ? colors.primary : 'transparent',
                    }}
                  >
                    <ItemIcon iconName={name} color={on ? (color ?? neutral) : neutral} />
                  </Tappable>
                );
              })}
              {Array.from({ length: ICONS_PER_ROW - item.icons.length }, (_, i) => (
                <View key={`pad${i}`} style={{ flex: 1, maxWidth: 72 }} />
              ))}
            </View>
          )
        }
      />
    </Sheet>
  );
}

// ---------------------------------------------------------------- colors

function Swatch({ color, selected, onPress }: { color: number; selected: boolean; onPress: () => void }): ReactNode {
  const { colors } = useFern();
  const hex = argbToHex(color).slice(0, 7);
  return (
    <Tappable
      onPress={onPress}
      borderless
      accessibilityLabel={`Color ${hex}`}
      accessibilityState={{ selected }}
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: selected ? colors.text : 'transparent',
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: hex,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected && <Icon icon={Icons.Check} size={18} color={onColor(hex)} strokeWidth={3} />}
      </View>
    </Tappable>
  );
}

export interface ColorSwatchesProps {
  /** selected ARGB */
  selected: number | null;
  onSelect: (argb: number) => void;
  /** one horizontally scrolling row (forms) or wrapped sections (default `'row'`) */
  layout?: 'row' | 'grid';
  style?: StyleProp<ViewStyle>;
}

/** The palette inline: a scrolling row for forms, or titled wrapped sections. Values are ARGB ints. */
export function ColorSwatches({ selected, onSelect, layout = 'row', style }: ColorSwatchesProps): ReactNode {
  const { space } = useFern();
  if (layout === 'row') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={style}
        contentContainerStyle={{ gap: space.xs, paddingVertical: space.xs }}
        keyboardShouldPersistTaps="handled"
      >
        {COLOR_SECTIONS.flatMap((s) => s.colors).map((c) => (
          <Swatch key={c} color={c} selected={sameArgb(c, selected)} onPress={() => onSelect(c)} />
        ))}
      </ScrollView>
    );
  }
  return (
    <View style={style}>
      {COLOR_SECTIONS.map((s) => (
        <View key={s.title}>
          <SectionHeader title={s.title} style={{ paddingTop: space.m }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {s.colors.map((c) => (
              <Swatch key={c} color={c} selected={sameArgb(c, selected)} onPress={() => onSelect(c)} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export interface ColorPickerProps {
  visible: boolean;
  onDismiss: () => void;
  /** selected ARGB */
  selected: number | null;
  /** picked (ARGB int, as `Color.toArgb()`); the sheet closes itself */
  onSelect: (argb: number) => void;
}

/** The Kotlin color palette (primary, light, dark) in a sheet. */
export function ColorPicker({ visible, onDismiss, selected, onSelect }: ColorPickerProps): ReactNode {
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={stringResource(R.string.choose_color)}>
      <ColorSwatches
        layout="grid"
        selected={selected}
        onSelect={(c) => {
          onSelect(c);
          onDismiss();
        }}
      />
    </Sheet>
  );
}

// ---------------------------------------------------------------- accounts

export interface AccountPickerProps<A extends AnyAccount> {
  visible: boolean;
  onDismiss: () => void;
  /** legacy `Account[]` (EditTransaction, EditPlanned, Loans) or domain accounts */
  accounts: readonly A[];
  /** currency for accounts without their own */
  baseCurrency: string;
  selectedId?: UUID | null;
  /** picked; the sheet closes itself */
  onSelect: (account: A) => void;
  /** "Add account" row (open `AccountEditSheet`) */
  onAddNew?: () => void;
  /** accounts that can't be picked (e.g. the transfer's source account) */
  disabledIds?: readonly UUID[];
  /** default `R.string.account` */
  title?: string;
}

export function AccountPicker<A extends AnyAccount>({
  visible,
  onDismiss,
  accounts,
  baseCurrency,
  selectedId,
  onSelect,
  onAddNew,
  disabledIds,
  title,
}: AccountPickerProps<A>): ReactNode {
  const { space } = useFern();
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={title ?? stringResource(R.string.account)}>
      <View style={{ gap: space.xxs }}>
        {accounts.map((a) => {
          const id = accountInfo(a).id;
          return (
            <AccountRow
              key={id}
              account={a}
              baseCurrency={baseCurrency}
              selected={id === selectedId}
              disabled={disabledIds?.includes(id)}
              onPress={() => {
                onSelect(a);
                onDismiss();
              }}
            />
          );
        })}
        {onAddNew && (
          <>
            {accounts.length > 0 && <Divider style={{ marginVertical: space.xs }} />}
            <ListRow
              title={stringResource(R.string.add_account)}
              icon={Icons.Add}
              onPress={() => {
                onDismiss();
                onAddNew();
              }}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------- categories

export interface CategoryPickerProps {
  visible: boolean;
  onDismiss: () => void;
  categories: readonly Category[];
  /** selected `category.id.value` */
  selectedId?: UUID | null;
  /** picked; the sheet closes itself */
  onSelect: (category: Category) => void;
  /** "Clear" in the header while something is selected (EditTransaction: `OnCategoryChanged(null)`) */
  onClear?: () => void;
  /** "Add category" row (open `CategoryEditSheet`) */
  onAddNew?: () => void;
  /** long-press a category to edit it */
  onEdit?: (category: Category) => void;
  /** default `R.string.choose_category` */
  title?: string;
}

/** Category list with search (when there are many), "add new", optional clear and long-press edit. */
export function CategoryPicker({
  visible,
  onDismiss,
  categories,
  selectedId,
  onSelect,
  onClear,
  onAddNew,
  onEdit,
  title,
}: CategoryPickerProps): ReactNode {
  const { space } = useFern();
  const [query, setQuery] = useState('');
  const q = toLowerCaseLocal(query.trim());
  const shown = q === '' ? categories : categories.filter((c) => toLowerCaseLocal(c.name.value).includes(q));
  return (
    <Sheet
      visible={visible}
      onDismiss={() => {
        setQuery('');
        onDismiss();
      }}
      title={title ?? stringResource(R.string.choose_category)}
      headerAction={
        onClear && selectedId != null ? (
          <Button
            label="Clear"
            variant="ghost"
            size="s"
            onPress={() => {
              onClear();
              onDismiss();
            }}
          />
        ) : undefined
      }
    >
      <View style={{ gap: space.xxs }}>
        {categories.length > 8 && (
          <SearchField value={query} onChangeText={setQuery} style={{ marginBottom: space.s }} />
        )}
        {shown.map((c) => (
          <CategoryRow
            key={c.id.value}
            category={c}
            selected={c.id.value === selectedId}
            onPress={() => {
              setQuery('');
              onSelect(c);
              onDismiss();
            }}
            onLongPress={onEdit ? () => onEdit(c) : undefined}
          />
        ))}
        {onAddNew && (
          <>
            {shown.length > 0 && <Divider style={{ marginVertical: space.xs }} />}
            <ListRow
              title={stringResource(R.string.add_category)}
              icon={Icons.Add}
              onPress={() => {
                onDismiss();
                onAddNew();
              }}
            />
          </>
        )}
      </View>
    </Sheet>
  );
}
