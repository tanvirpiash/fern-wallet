/**
 * Pickers (all `Sheet`s; tapping an option selects it and closes the sheet):
 * - `CurrencyPicker` (+ embeddable `CurrencyList` for full-screen use, e.g. onboarding)
 * - `IconPicker` (the app's custom item icons) and `ColorPicker` (+ inline `ColorSwatches` for forms)
 * - `AccountPicker`, `CategoryPicker` (list + "add new")
 *
 * Functional reference: Kotlin `CurrencyModal`/`CurrencyPicker`, `ChooseIconModal`, the color picker,
 * EditTransaction `ChooseAccount`/`ChooseCategoryModal`.
 */
import { useDeferredValue, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { FlatList, ScrollView, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import type { Account } from '@fern/features/accounts/data/accounts';
import type { Category } from '@fern/features/categories/data/categories';
import {
  argbToHex,
  Button,
  Divider,
  EmptyState,
  GroupedRow,
  groupPosition,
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
  type GroupPosition,
} from '@fern/fern/ui';
import { toLowerCaseLocal, isBlank } from '@fern/core/text';
import { AccountRow } from './accounts';
import { CategoryRow } from './categories';
import { COLOR_SECTIONS, sameArgb } from './data/colors';
import { ICON_SECTIONS, iconLabel, searchIconSections, type IconSection } from './data/icons';
import { t } from '@fern/core/i18n';
import { type CurrencyInfo, availableCurrencies } from '@fern/core/money/currency';

/** Picker sheets with long lists get a fixed body height so they don't jump while filtering. */
/** The `gap` between picker rows (a FlatList separator). */
function RowGap(): ReactNode {
  const { space } = useFern();
  return <View style={{ height: space.xxs }} />;
}

/**
 * A picker sheet's list (`<Sheet scroll={false}>`): as tall as its rows, scrolling inside the sheet. The first render
 * has enough rows (≥ 60 dp each) to fill the tallest sheet, so it opens at its final height instead of growing with
 * later batches; about three screens stay mounted.
 */
const SHEET_LIST = { style: { flexGrow: 0 }, initialNumToRender: 15, windowSize: 5 } as const;

function useListHeight(fraction = 0.62): number {
  const { height } = useWindowDimensions();
  return Math.round(height * fraction);
}

// ---------------------------------------------------------------- currency

type CurrencyItem =
  | { readonly kind: 'letter'; readonly key: string; readonly letter: string }
  | { readonly kind: 'currency'; readonly key: string; readonly currency: CurrencyInfo; readonly pos: GroupPosition };

/** Kotlin `CurrencyList`: filter by code/name prefix, sort by code, crypto last, letter dividers. */
function currencyItems(all: readonly CurrencyInfo[], query: string): CurrencyItem[] {
  const q = toLowerCaseLocal(query.trim());
  const filtered = all
    .filter((it) => isBlank(q) || toLowerCaseLocal(it.code).startsWith(q) || toLowerCaseLocal(it.name).startsWith(q))
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
    .sort((a, b) => Number(a.isCrypto) - Number(b.isCrypto));
  // one card group per letter (`GroupedRow` positions)
  const groups: { letter: string; currencies: CurrencyInfo[] }[] = [];
  for (const c of filtered) {
    const letter = c.isCrypto ? t('crypto') : (Array.from(c.code)[0] ?? '');
    const lastGroup = groups.at(-1);
    if (lastGroup?.letter === letter) lastGroup.currencies.push(c);
    else groups.push({ letter, currencies: [c] });
  }
  return groups.flatMap(({ letter, currencies }) => [
    { kind: 'letter', key: `l:${letter}`, letter } as const,
    ...currencies.map(
      (c, i) =>
        ({
          kind: 'currency',
          key: `c:${c.code}:${String(c.isCrypto)}`,
          currency: c,
          pos: groupPosition(i, currencies.length),
        }) as const,
    ),
  ]);
}

export interface CurrencyListProps {
  /** selected currency code */
  selected: string | null;
  onSelect: (code: string, currency: CurrencyInfo) => void;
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
  const all = useMemo(() => availableCurrencies(), []);
  // the field shows each key at once; the list follows in a render React can interrupt with the next key
  const listQuery = useDeferredValue(query);
  const items = useMemo(() => currencyItems(all, listQuery), [all, listQuery]);
  return (
    <View style={[{ flex: 1, gap: space.s }, style]}>
      {searchable && <SearchField value={query} onChangeText={setQuery} placeholder={t('search_currency')} />}
      <FlatList
        strictMode
        data={items}
        keyExtractor={(it) => it.key}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={ListHeaderComponent}
        contentContainerStyle={contentContainerStyle}
        initialNumToRender={20}
        renderItem={({ item }) =>
          item.kind === 'letter' ? (
            <SectionHeader title={item.letter} style={{ paddingTop: space.l, paddingBottom: space.s, minHeight: 32 }} />
          ) : (
            <GroupedRow position={item.pos} dividerInset={space.l}>
              <ListRow
                title={item.currency.code}
                subtitle={item.currency.name}
                selected={item.currency.code === selected}
                onPress={() => onSelect(item.currency.code, item.currency)}
              />
            </GroupedRow>
          )
        }
        ListEmptyComponent={
          <EmptyState
            icon={Icons.Search}
            title={`No currency matches “${listQuery}”`}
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
  onSelect: (code: string, currency: CurrencyInfo) => void;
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
      title={title ?? t('choose_currency')}
      subtitle={t('supports_crypto')}
      scroll={false}
    >
      {/* shrinks with the sheet when the search opens the keyboard (else the list's end sat under it, unreachable) */}
      <View style={{ height, flexShrink: 1 }}>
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

function iconItems(sections: readonly IconSection[]): IconItem[] {
  return sections.flatMap((s) => {
    const rows: IconItem[] = [{ kind: 'title', key: `t:${s.title}`, title: s.title }];
    for (let i = 0; i < s.icons.length; i += ICONS_PER_ROW) {
      rows.push({ kind: 'row', key: `r:${s.title}:${i}`, icons: s.icons.slice(i, i + ICONS_PER_ROW) });
    }
    return rows;
  });
}

let allIconItems: readonly IconItem[] | null = null;
/** Every section's rows, built the first time the picker shows them (not when the app starts). */
const allIconRows = (): readonly IconItem[] => (allIconItems ??= iconItems(ICON_SECTIONS));

export interface IconPickerProps {
  visible: boolean;
  onDismiss: () => void;
  /** selected icon value (`Account.icon`, `Category.icon`): a classic name or `lucide:<glyph>` */
  selected: string | null;
  /** the item's color (ARGB) — the selected tile is drawn in it */
  color: number | null;
  /** picked; the sheet closes itself */
  onSelect: (icon: string) => void;
}

/**
 * Grid of the item icons (all Lucide glyphs, `ICON_SECTIONS`): the Kotlin picker's sections first, then Fern's extra
 * sections. A search field filters by name, keywords and section title.
 */
export function IconPicker({ visible, onDismiss, selected, color, onSelect }: IconPickerProps): ReactNode {
  const { colors, radius, space } = useFern();
  const height = useListHeight(0.7);
  const [query, setQuery] = useState('');
  // the field shows each key at once; the grid follows in a render React can interrupt with the next key
  const listQuery = useDeferredValue(query);
  const items = useMemo(
    () => (isBlank(listQuery) ? allIconRows() : iconItems(searchIconSections(listQuery))),
    [listQuery],
  );
  // each opening starts with an empty search (state adjusted during render, like `useOpenSession`)
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setQuery('');
  }
  return (
    <Sheet visible={visible} onDismiss={onDismiss} title={t('choose_icon')} scroll={false}>
      {/* shrinks with the sheet when the search opens the keyboard (see CurrencyPicker) */}
      <View style={{ height, flexShrink: 1, gap: space.s }}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('search_icons')} />
        <FlatList
          strictMode
          style={{ flex: 1 }}
          data={items}
          keyExtractor={(it) => it.key}
          keyboardShouldPersistTaps="handled"
          // rows of SVG icons: render about two screens around the visible one (the default 21 kept the JS thread
          // busy mounting hundreds of icons after the sheet opened)
          initialNumToRender={12}
          windowSize={5}
          maxToRenderPerBatch={6}
          ListEmptyComponent={
            <EmptyState
              icon={Icons.Search}
              title={t('no_icon_matches', listQuery.trim())}
              style={{ paddingVertical: space.xxl }}
            />
          }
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
                      accessibilityLabel={iconLabel(name)}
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
                      <ItemIcon iconName={name} color={on ? color : null} neutral={!on || color == null} />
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
      </View>
    </Sheet>
  );
}

// ---------------------------------------------------------------- colors

/**
 * A spoken name for an ARGB color ("dark blue", "light green", "gray"): the palette has no names, and a hex code
 * meant nothing to a screen reader user.
 */
export function colorName(argb: number): string {
  const r = ((argb >> 16) & 255) / 255;
  const g = ((argb >> 8) & 255) / 255;
  const b = (argb & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  const shade = lightness < 0.3 ? 'dark ' : lightness > 0.75 ? 'light ' : '';
  if (chroma < 0.12) return lightness < 0.15 ? 'black' : lightness > 0.9 ? 'white' : `${shade}gray`;
  let hue = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  hue = (hue * 60 + 360) % 360;
  const names: readonly [number, string][] = [
    [15, 'red'],
    [40, 'orange'],
    [65, 'yellow'],
    [160, 'green'],
    [195, 'teal'],
    [250, 'blue'],
    [290, 'purple'],
    [350, 'pink'],
    [360, 'red'],
  ];
  return `${shade}${names.find(([limit]) => hue < limit)?.[1] ?? 'red'}`;
}

function Swatch({ color, selected, onPress }: { color: number; selected: boolean; onPress: () => void }): ReactNode {
  const { colors, radius, touch } = useFern();
  const hex = argbToHex(color).slice(0, 7);
  return (
    <Tappable
      onPress={onPress}
      borderless
      hitSlop={(touch - 44) / 2}
      accessibilityLabel={colorName(color)}
      accessibilityState={{ selected }}
      style={{
        width: 44,
        height: 44,
        borderRadius: radius.pill,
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
          borderRadius: radius.pill,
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
    <Sheet visible={visible} onDismiss={onDismiss} title={t('choose_color')}>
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

export interface AccountPickerProps<A extends Account> {
  visible: boolean;
  onDismiss: () => void;
  accounts: readonly A[];
  /** currency for accounts without their own */
  baseCurrency: string;
  selectedId?: string | null;
  /** picked; the sheet closes itself */
  onSelect: (account: A) => void;
  /** "Add account" row (open `AccountEditSheet`) */
  onAddNew?: () => void;
  /** accounts that can't be picked (e.g. the transfer's source account) */
  disabledIds?: readonly string[];
  /** default `R.string.account` */
  title?: string;
}

export function AccountPicker<A extends Account>({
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
    <Sheet visible={visible} onDismiss={onDismiss} title={title ?? t('account')}>
      <View style={{ gap: space.xxs }}>
        {accounts.map((a) => {
          const id = a.id;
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
              title={t('add_account')}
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
  /** selected `category.id` */
  selectedId?: string | null;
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
  // the field shows each key at once; the rows follow in a render React can interrupt with the next key
  const q = toLowerCaseLocal(useDeferredValue(query).trim());
  const shown = q === '' ? categories : categories.filter((c) => toLowerCaseLocal(c.name).includes(q));
  return (
    <Sheet
      visible={visible}
      onDismiss={() => {
        setQuery('');
        onDismiss();
      }}
      title={title ?? t('choose_category')}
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
      scroll={false}
    >
      {/* a FlatList: opening the sheet (in the amount flow of a new transaction) mounts the first rows, not all */}
      <FlatList
        strictMode
        {...SHEET_LIST}
        data={shown}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          categories.length > 8 ? (
            <SearchField value={query} onChangeText={setQuery} style={{ marginBottom: space.s + space.xxs }} />
          ) : undefined
        }
        renderItem={({ item: c }) => (
          <CategoryRow
            category={c}
            selected={c.id === selectedId}
            onPress={() => {
              setQuery('');
              onSelect(c);
              onDismiss();
            }}
            onLongPress={onEdit ? () => onEdit(c) : undefined}
          />
        )}
        ListFooterComponent={
          onAddNew ? (
            <View style={{ gap: space.xxs, paddingTop: shown.length > 0 ? space.xxs : 0 }}>
              {shown.length > 0 && <Divider style={{ marginVertical: space.xs }} />}
              <ListRow
                title={t('add_category')}
                icon={Icons.Add}
                onPress={() => {
                  onDismiss();
                  onAddNew();
                }}
              />
            </View>
          ) : undefined
        }
      />
    </Sheet>
  );
}
