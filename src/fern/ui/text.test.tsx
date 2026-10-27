/**
 * Text layout decisions for long names (100+ characters, no spaces), emoji and large font scales (Android 1.3–2.0):
 * labels end in "…" inside their control instead of running off it, controls with text grow instead of clipping it,
 * amounts shrink instead of being cut.
 */
import type { ReactElement } from 'react';
import { Dimensions, StyleSheet } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './actions';
import { EmptyState } from './feedback';
import { Icons } from './icons';
import { MoneyText } from './lists';
import { TopBar } from './navigation';
import { Avatar, Badge, firstGrapheme } from './primitives';
import { Chip, Segmented } from './selection';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

async function render(node: ReactElement): Promise<ReactTestRenderer> {
  await act(async () => {
    renderer = create(node);
  });
  return renderer!;
}

const LONG = 'X'.repeat(120);
const is = (node: ReactTestInstance, name: string): boolean => (node.type as unknown) === name;
const style = (node: ReactTestInstance): Record<string, unknown> => StyleSheet.flatten(node.props.style);
/** the host Text whose content is `text` */
const textNode = (r: ReactTestRenderer, text: string): ReactTestInstance =>
  r.root.find((n) => is(n, 'Text') && n.props.children === text);

describe('long labels stay inside their control', () => {
  it('Chip: never wider than its row, the label on one line ending in "…" (Material 3 chip)', async () => {
    const r = await render(<Chip label={`#${LONG}`} icon={Icons.Tag} onPress={() => undefined} />);
    expect(style(r.root.findAll((n) => is(n, 'View'))[0]!)).toMatchObject({ maxWidth: '100%' });
    const label = r.root.find((n) => is(n, 'Text.Compose') && n.props.children === `#${LONG}`);
    expect(label.props).toMatchObject({ maxLines: 1, overflow: 'ellipsis' });
  });

  it('Badge (tag names on a transaction): same', async () => {
    const r = await render(<Badge label={LONG} tone="accent" />);
    const box = r.root.findAll((n) => is(n, 'View'))[0]!;
    expect(style(box)).toMatchObject({ maxWidth: '100%', minHeight: 26 });
    expect(style(textNode(r, LONG)).flexShrink).toBe(1);
  });

  it('Button: label on one line ending in "…", height is a minimum (Material 3 button)', async () => {
    const r = await render(<Button label={LONG} onPress={() => undefined} fullWidth />);
    const button = r.root.find((n) => is(n, 'Button'));
    expect(button.props.modifiers).toContainEqual({ $type: 'defaultMinSize', options: { minHeight: 48 } });
    expect(button.props.modifiers).toContainEqual({ $type: 'fillMaxWidth', fraction: undefined });
    const label = r.root.find((n) => is(n, 'Text.Compose') && n.props.children === LONG);
    expect(label.props).toMatchObject({ maxLines: 1, overflow: 'ellipsis' });
  });

  it('Segmented: option labels on one line, ending in "…" (Material 3 segmented buttons)', async () => {
    const r = await render(
      <Segmented
        value="a"
        onChange={() => undefined}
        options={[
          { value: 'a', label: 'Expense', icon: Icons.Expense },
          { value: 'b', label: 'Transfer', icon: Icons.Transfer },
        ]}
      />,
    );
    const label = r.root.find((n) => is(n, 'Text.Compose') && n.props.children === 'Transfer');
    expect(label.props).toMatchObject({ maxLines: 1, overflow: 'ellipsis' });
  });

  it('TopBar: title and subtitle on one line each, ending in "…" (Material 3 top app bar)', async () => {
    const r = await render(<TopBar title={LONG} subtitle="Base currency USD" onBack={() => undefined} />);
    const title = r.root.find((n) => is(n, 'Text.Compose') && n.props.children === LONG);
    expect(title.props).toMatchObject({ maxLines: 1, overflow: 'ellipsis' });
    const back = r.root.find((n) => is(n, 'TopAppBar.NavigationIcon')).find((n) => is(n, 'IconButton'));
    expect(back.props.modifiers).toContainEqual({ $type: 'semantics', params: { contentDescription: 'Back' } });
  });
});

describe('amounts', () => {
  const valueText = (r: ReactTestRenderer, start: string): ReactTestInstance =>
    r.root.find((n) => is(n, 'Text') && String(n.props.children).startsWith(start));
  const shrinks = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.5 };

  it('one line, shrink to fit instead of "1,234,5…": headlines always', async () => {
    const r = await render(<MoneyText amount={123456789012.34} currency="USD" size="XL" />);
    expect(valueText(r, '123').props).toMatchObject(shrinks);
    await act(async () => r.update(<MoneyText amount={5} currency="USD" size="L" />));
    expect(valueText(r, '5').props).toMatchObject(shrinks);
  });

  it('rows: a short amount keeps its width (no font-size search), a long one or a big font scale shrinks', async () => {
    const r = await render(<MoneyText amount={1234.56} currency="USD" kind="expense" size="M" />);
    const short = valueText(r, '−1,234.56');
    expect(short.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: false });
    expect(style(short).flexShrink).toBe(0);
    // "−12,345.67": 10 characters
    await act(async () => r.update(<MoneyText amount={12345.67} currency="USD" kind="expense" size="S" />));
    expect(valueText(r, '−12,345.67').props).toMatchObject(shrinks);
    expect(style(valueText(r, '−12,345.67')).flexShrink).toBe(1);
    const metrics = Dimensions.get('window') as { fontScale: number };
    metrics.fontScale = 1.5;
    try {
      await act(async () => r.update(<MoneyText amount={1.5} currency="USD" size="M" />));
      expect(valueText(r, '1.50').props).toMatchObject(shrinks);
    } finally {
      metrics.fontScale = 1;
    }
  });
});

describe('emoji', () => {
  it('Avatar shows the whole first emoji, not half a surrogate pair', async () => {
    expect(firstGrapheme('🦊 Fox')).toBe('🦊');
    expect(firstGrapheme('👩‍💻 Dev')).toBe('👩‍💻');
    expect(firstGrapheme('🇧🇩')).toBe('🇧🇩');
    expect(firstGrapheme('éva')).toBe('é');
    const r = await render(<Avatar name=" 🦊 Fox" icon={Icons.User} />);
    expect(r.root.find((n) => is(n, 'Text')).props.children).toBe('🦊');
  });
});

describe('empty states', () => {
  it('fill: centered in the space under the list header', async () => {
    const r = await render(<EmptyState title="No loans" fill />);
    expect(style(r.root.findAll((n) => is(n, 'View'))[0]!)).toMatchObject({ flex: 1, justifyContent: 'center' });
  });
});
