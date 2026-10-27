/**
 * Screen-reader structure: a tappable row is one element that reads its content (no title-only label), an amount in
 * it describes itself instead of being an element of its own, and a switch row is one switch.
 */
import type { ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { ListRow, MoneyText, moneySpoken } from './lists';
import { SwitchRow } from './selection';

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

const hosts = (r: ReactTestRenderer, name: string): ReactTestInstance[] =>
  r.root.findAll((n) => (n.type as unknown) === name);
const amountView = (r: ReactTestRenderer): ReactTestInstance =>
  r.root.find((n) => (n.type as unknown) === 'View' && n.props.accessibilityLabel === '12.50 USD');

describe('screen reader structure', () => {
  it('an amount on its own is an element; in a row its words are read with the row (Compose list item)', async () => {
    const alone = await render(<MoneyText amount={12.5} currency="USD" />);
    expect(amountView(alone).props.accessible).toBe(true);

    const row = await render(
      <ListRow
        title="Food"
        subtitle="3 transactions"
        trailing={<MoneyText amount={12.5} currency="USD" />}
        trailingLabel={moneySpoken(12.5, 'USD')}
        onPress={() => undefined}
      />,
    );
    const item = hosts(row, 'ListItem')[0]!;
    expect(item.props.modifiers).toContainEqual({
      $type: 'semantics',
      params: { contentDescription: 'Food, 3 transactions, 12.50 USD' },
    });
    // the amount's own view is hidden (no second element)
    const hidden = row.root.find((n) => n.props.importantForAccessibility === 'no-hide-descendants');
    expect(hidden.findAll((n) => n === amountView(row))).toHaveLength(1);
  });

  it('a switch row is one switch (role and state from Compose; the switch in it only shows the value)', async () => {
    const r = await render(<SwitchRow title="Lock app" value onChange={() => undefined} />);
    const item = hosts(r, 'ListItem')[0]!;
    expect(item.props.modifiers.find((m: { $type: string }) => m.$type === 'toggleable')).toMatchObject({
      value: true,
      options: { role: 'switch' },
    });
    expect(hosts(r, 'Switch')[0]!.props.onCheckedChange).toBeUndefined();
  });
});
