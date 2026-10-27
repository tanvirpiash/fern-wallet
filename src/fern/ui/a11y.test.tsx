/**
 * Screen-reader structure: a tappable row is one element that reads its content (no title-only label), an amount in
 * it describes itself instead of being an element of its own, and a switch row is one switch.
 */
import type { ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { ListRow, MoneyText } from './lists';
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
  it('an amount on its own is an element; inside a tappable row it only describes itself', async () => {
    const alone = await render(<MoneyText amount={12.5} currency="USD" />);
    expect(amountView(alone).props.accessible).toBe(true);

    const row = await render(
      <ListRow
        title="Food"
        subtitle="3 transactions"
        trailing={<MoneyText amount={12.5} currency="USD" />}
        onPress={() => undefined}
      />,
    );
    expect(amountView(row).props.accessible).toBe(false);
    // the row has no label of its own: Android reads its title, subtitle and the amount's description
    expect(hosts(row, 'Touchable')[0]!.props.accessibilityLabel).toBeUndefined();
  });

  it('a switch row is one switch (the switch in it only shows the value)', async () => {
    const r = await render(<SwitchRow title="Lock app" value onChange={() => undefined} />);
    const touchables = hosts(r, 'Touchable');
    expect(touchables).toHaveLength(1);
    expect(touchables[0]!.props).toMatchObject({ accessibilityRole: 'switch', accessibilityState: { checked: true } });
  });

  it('a long press is reachable with TalkBack (gesture-handler needs the "longpress" action)', async () => {
    const calls: string[] = [];
    const r = await render(
      <ListRow title="Cash" onPress={() => calls.push('press')} onLongPress={() => calls.push('long')} />,
    );
    const row = hosts(r, 'Touchable')[0]!;
    expect(row.props.accessibilityActions).toEqual([{ name: 'longpress' }]);
    await act(async () => row.props.onAccessibilityAction({ nativeEvent: { actionName: 'longpress' } }));
    expect(calls).toEqual(['long']);
    // without a long press there is no such action
    await act(async () => r.update(<ListRow title="Cash" onPress={() => undefined} />));
    expect(hosts(r, 'Touchable')[0]!.props.accessibilityActions).toBeUndefined();
  });
});
