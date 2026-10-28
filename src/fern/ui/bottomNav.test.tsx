/** The bottom navigation bar: a dark bar with a round notch for the raised center action; the tabs are icons. */
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Icons } from './icons';
import { BottomNav, bottomNavPath, NOTCH_HALF_WIDTH } from './navigation';

vi.mock('react-native-safe-area-context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-native-safe-area-context')>()),
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let renderer: ReactTestRenderer | null = null;
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
});

const ITEMS = [
  { key: 'home', label: 'Home', icon: Icons.Home },
  { key: 'accounts', label: 'Accounts', icon: Icons.Accounts },
] as const;

describe('bottomNavPath', () => {
  it('a rounded bar with the notch centered: shoulders start the same distance either side of the middle', () => {
    const d = bottomNavPath(360, 28, true);
    expect(d.startsWith('M 0 28 A 28 28 0 0 1 28 0 ')).toBe(true);
    expect(d).toContain(`L ${180 - NOTCH_HALF_WIDTH} 0 `);
    expect(d).toContain(`A 14 14 0 0 1 ${180 + NOTCH_HALF_WIDTH} 0 `);
    // the half circle under the bubble: radius 36 = bubble 30 + gap 6, sweeping down
    expect(d).toContain('A 36 36 0 0 0 ');
    expect(d.endsWith('Z')).toBe(true);
  });

  it('the shoulder circle touches the top edge and the notch circle (no corner where they meet)', () => {
    // centers 36 + 14 apart: (NOTCH_HALF_WIDTH, 14) from the notch center on the top edge
    expect(Math.hypot(NOTCH_HALF_WIDTH, 14)).toBeCloseTo(36 + 14, 10);
  });

  it('without a center action the top edge is straight', () => {
    expect(bottomNavPath(360, 28, false)).not.toContain('A 36 36');
  });
});

describe('BottomNav', () => {
  it('icon tabs with their labels for TalkBack, the selected one marked; the raised + in the notch', async () => {
    const onSelect = vi.fn();
    const onAdd = vi.fn();
    await act(async () => {
      renderer = create(
        <BottomNav
          items={ITEMS}
          selected="home"
          onSelect={onSelect}
          centerAction={{ icon: Icons.Add, label: 'Add transaction', onPress: onAdd }}
        />,
      );
    });
    const tabs = renderer!.root.findAll((n) => n.props.accessibilityRole === 'tab' && typeof n.type === 'string');
    expect(tabs.map((it) => [it.props.accessibilityLabel, it.props.accessibilityState?.selected])).toEqual([
      ['Home', true],
      ['Accounts', false],
    ]);
    await act(async () => tabs[1]!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('accounts');

    const add = renderer!.root.find(
      (n) => n.props.accessibilityLabel === 'Add transaction' && typeof n.type === 'string',
    );
    await act(async () => add.props.onPress());
    expect(onAdd).toHaveBeenCalled();
    // the bar's outline (the icons are paths too), notched
    const bar = renderer!.root.findAll((n) => n.type === ('Path' as never) && String(n.props.d).startsWith('M 0 '));
    expect(bar).toHaveLength(1);
    expect(bar[0]!.props.d).toContain('A 36 36');
  });
});
