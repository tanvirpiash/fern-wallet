/**
 * Item icons (no Kotlin counterpart for the drawing): every stored icon value the Kotlin app knows draws a Lucide
 * glyph, the picker's `lucide:*` extras resolve and never collide with classic names, and `ItemIcon` draws one glyph size
 * per tile size whatever the icon.
 */
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { describe, expect, it } from 'vitest';
import { iconAsset } from '@fern/core/values';
import { ICON_SECTIONS, iconLabel, searchIconSections } from '@fern/fern/components/data/icons';
import { ItemIcon } from '@fern/fern/ui';
import {
  ITEM_GLYPH_NAMES,
  CUSTOM_ICON_GLYPHS,
  VUE_ICON_GLYPHS,
  itemGlyph,
  itemGlyphName,
  itemIconGlyph,
  LUCIDE_ICON_PREFIX,
} from '@fern/fern/ui/itemIcons';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The Kotlin app's `ic_custom_<name>_{s,m,l}` icons. */
const CUSTOM_NAMES = (
  'account ada atom bank bills birthday btc calculator calendar camera cash category chemistry clothes2 clothes ' +
  'coffee connect crown diamond dna doctor document doge drink education eth family farmacy fingerprint fishfood ' +
  'fitness food2 fooddrink furniture gambling game gears gift groceries hairdresser health hike house insurance ' +
  'label leaf loan location makeup music notice orderfood2 orderfood palette people pet plant programming ' +
  'relationship restaurant revolut rocket safe sail selfdevelopment server shopping2 shopping sports star stats ' +
  'tools transfer transport travel trees vehicle work xrp zeus'
).split(' ');

const pickerIcons = ICON_SECTIONS.flatMap((s) => s.icons);
const extras = pickerIcons.filter((icon) => icon.startsWith(LUCIDE_ICON_PREFIX));

describe('item icon glyphs', () => {
  it('every glyph is the Lucide icon of its name', async () => {
    expect(ITEM_GLYPH_NAMES).toHaveLength(513);
    for (const name of ITEM_GLYPH_NAMES) {
      const module = (await import(`lucide-react-native/icons/${name}`)) as { default: unknown };
      expect(itemGlyph(name), name).toBe(module.default);
      // loaded once
      expect(itemGlyph(name), name).toBe(itemGlyph(name));
    }
  });

  it('maps every classic icon name to its own glyph', () => {
    expect(CUSTOM_NAMES).toHaveLength(80);
    expect(Object.keys(CUSTOM_ICON_GLYPHS).sort()).toEqual([...CUSTOM_NAMES].sort());
    for (const name of CUSTOM_NAMES) expect(itemIconGlyph(name), name).toBe(itemGlyph(CUSTOM_ICON_GLYPHS[name]!));
    expect(new Set(Object.values(CUSTOM_ICON_GLYPHS)).size).toBe(80);
    for (const [a, b] of [
      ['food2', 'fooddrink'],
      ['clothes', 'clothes2'],
      ['shopping', 'shopping2'],
      ['orderfood', 'orderfood2'],
    ] as const) {
      expect(itemGlyphName(a)).not.toBe(itemGlyphName(b));
    }
  });

  it('maps the Kotlin picker "new format" names (ic_vue_*), brands and crypto included', () => {
    expect(Object.keys(VUE_ICON_GLYPHS)).toHaveLength(305);
    for (const name of Object.keys(VUE_ICON_GLYPHS)) {
      expect(name).toMatch(/^ic_vue_[a-z]+_\w+$/);
      expect(itemIconGlyph(name), name).not.toBeNull();
    }
    expect(itemGlyphName('ic_vue_crypto_bitcoin')).toBe('bitcoin');
    expect(itemGlyphName('ic_vue_brands_spotify')).not.toBeNull();
  });

  it('normalizes like Kotlin and returns null for unknown values', () => {
    expect(itemGlyphName(' Food 2 ')).toBe(CUSTOM_ICON_GLYPHS['food2']);
    expect(itemGlyphName('LUCIDE:Pizza')).toBe('pizza');
    for (const unknown of [
      null,
      '',
      'nope',
      'food',
      'ic_custom_food2_m',
      'lucide:',
      'lucide:not-a-glyph',
      'toString',
    ]) {
      expect(itemIconGlyph(unknown), String(unknown)).toBeNull();
    }
  });
});

describe('icon picker sections', () => {
  it('starts with the Classic section and every entry draws', () => {
    expect(ICON_SECTIONS[0]!.title).toBe('Classic');
    expect(ICON_SECTIONS[0]!.icons).toHaveLength(74);
    for (const icon of pickerIcons) expect(itemIconGlyph(icon), icon).not.toBeNull();
  });

  it('shows each glyph once', () => {
    expect(new Set(pickerIcons).size).toBe(pickerIcons.length);
    const glyphs = pickerIcons.map((icon) => itemGlyphName(icon));
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });

  it('lucide:* extras resolve, are distinct and cannot collide with classic names', () => {
    expect(extras.length).toBeGreaterThanOrEqual(150);
    expect(extras.length).toBeLessThanOrEqual(250);
    const customValues = [...Object.keys(CUSTOM_ICON_GLYPHS), ...Object.keys(VUE_ICON_GLYPHS)];
    for (const name of customValues) expect(name).not.toContain(':');
    for (const icon of extras) {
      expect(icon).toMatch(/^lucide:[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(ITEM_GLYPH_NAMES, icon).toContain(icon.slice(LUCIDE_ICON_PREFIX.length));
      // stored as picked (Kotlin `IconAsset` rules: trimmed, lower case, no spaces)
      expect(iconAsset(icon)).toBe(icon);
    }
    // the extras come after the Kotlin sections
    const firstExtra = ICON_SECTIONS.findIndex((s) => s.icons.some((i) => i.startsWith(LUCIDE_ICON_PREFIX)));
    for (const s of ICON_SECTIONS.slice(firstExtra)) {
      for (const icon of s.icons) expect(icon.startsWith(LUCIDE_ICON_PREFIX), icon).toBe(true);
    }
  });

  it('labels read well', () => {
    expect(iconLabel('orderfood2')).toBe('Order food 2');
    expect(iconLabel('clothes2')).toBe('Clothes 2');
    expect(iconLabel('lucide:shopping-cart')).toBe('Shopping cart');
    expect(iconLabel('ic_vue_money_wallet_cards')).toBe('Wallet cards');
    expect(iconLabel('ic_vue_delivery_box1')).toBe('Box 1');
  });

  it('search filters by label, keyword and section', () => {
    const icons = (q: string) => searchIconSections(q).flatMap((s) => s.icons);
    expect(searchIconSections('')).toBe(ICON_SECTIONS);
    expect(icons('groceries')).toEqual(expect.arrayContaining(['groceries', 'lucide:groceries']));
    expect(icons('rent')).toContain('house');
    expect(icons('Shopping cart')).toEqual(['shopping2']);
    expect(icons('pets')).toEqual(expect.arrayContaining(['lucide:dog', 'lucide:bird']));
    expect(icons('zzzz')).toEqual([]);
  });
});

describe('ItemIcon', () => {
  const svgSizes = (iconName: string | null, size: 's' | 'm' | 'l') => {
    let renderer: ReactTestRenderer | null = null;
    act(() => {
      renderer = create(createElement(ItemIcon, { iconName, color: 0xff2e9e6b | 0, size }));
    });
    const svgs = renderer!.root.findAll((n) => (n.type as unknown) === 'Svg');
    expect(svgs).toHaveLength(1);
    const { width, height, stroke, strokeWidth } = svgs[0]!.props as Record<string, unknown>;
    act(() => renderer!.unmount());
    return { width, height, stroke, strokeWidth };
  };

  it('draws one glyph size per tile size, whatever the icon', () => {
    const names = ['food2', 'bank', 'ic_vue_money_wallet', 'ic_vue_crypto_dent', 'lucide:pizza', 'unknown', null];
    for (const [size, px] of [
      ['s', 16],
      ['m', 22],
      ['l', 32],
    ] as const) {
      // same size, stroke and user-color tint (ink on the item color) for every icon, the fallback included
      const expected = { width: px, height: px, stroke: '#FFFFFF', strokeWidth: 2 };
      for (const name of names) expect(svgSizes(name, size), `${name} ${size}`).toEqual(expected);
    }
  });
});
