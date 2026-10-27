/**
 * Touches in Compose controls (v1.7.0: no tap registered on a card or a glyph). Expo UI's `RNHostView` takes every
 * touch on its React Native content, so a Compose click target must not contain one: glyphs are Compose `Icon`s,
 * React Native content presses through React Native (`Tappable`).
 */
import type { ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Fab, IconButton } from './actions';
import { Icons } from './icons';
import { SearchField, TextField } from './inputs';
import { ListRow } from './lists';
import { BottomNav, TopBar } from './navigation';
import { Card, FText, IconTile } from './primitives';
import { Checkbox, Chip, Radio, Segmented, SwitchRow } from './selection';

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

const CLICK_MODIFIERS = new Set(['clickable', 'combinedClickable', 'toggleable', 'selectable']);

/** A Compose element that handles a click (an `onClick` prop or a click modifier). */
function isComposeClickTarget(n: ReactTestInstance): boolean {
  if (typeof n.type !== 'string') return false;
  if (typeof n.props.onClick === 'function') return true;
  const modifiers = n.props.modifiers as readonly { $type?: string }[] | undefined;
  return modifiers?.some((m) => m.$type != null && CLICK_MODIFIERS.has(m.$type)) ?? false;
}

const noop = (): void => undefined;

/** Every Fern control drawn with Compose, with its glyphs, dots and React Native slots in use. */
const CONTROLS: Record<string, ReactElement> = {
  'Button with icons': <Button label="Next" icon={Icons.Add} iconRight={Icons.ArrowRight} onPress={noop} />,
  IconButton: <IconButton icon={Icons.Close} label="Close" onPress={noop} />,
  Fab: <Fab icon={Icons.Add} label="Add" onPress={noop} />,
  'Chip with icon and ×': <Chip label="Food" icon={Icons.Tag} selected onPress={noop} onRemove={noop} />,
  'Chip with dot and ✎': <Chip label="Food" dot={0xff2e9e6b} onPress={noop} onEdit={noop} />,
  'Chip as a label': <Chip label="Food" dot={0xff2e9e6b} />,
  'TextField with icon': <TextField value="" label="Name" icon={Icons.User} onChangeText={noop} />,
  'SearchField with text': <SearchField value="eu" onChangeText={noop} />,
  TopBar: <TopBar title="Settings" onBack={noop} actions={<FText>Skip</FText>} />,
  BottomNav: (
    <BottomNav
      items={[
        { key: 'home', label: 'Home', icon: Icons.Home },
        { key: 'accounts', label: 'Accounts', icon: Icons.Accounts },
      ]}
      selected="home"
      onSelect={noop}
      centerAction={{ icon: Icons.Add, label: 'Add', onPress: noop }}
    />
  ),
  Segmented: (
    <Segmented
      options={[
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ]}
      value="a"
      onChange={noop}
    />
  ),
  Checkbox: <Checkbox checked label="Agree" onChange={noop} />,
  Radio: <Radio selected label="One" onPress={noop} />,
  SwitchRow: <SwitchRow title="Lock app" value onChange={noop} />,
  Card: (
    <Card onPress={noop}>
      <IconTile icon={Icons.Sprout} />
    </Card>
  ),
  ListRow: <ListRow title="Cash" leading={<IconTile icon={Icons.Wallet} />} chevron onPress={noop} />,
};

describe('Compose click targets hold no React Native content', () => {
  it.each(Object.entries(CONTROLS))('%s', async (_name, node) => {
    const r = await render(node);
    const offending = r.root
      .findAll(isComposeClickTarget)
      .filter((target) => target.findAll((n) => (n.type as unknown) === 'RNHostView').length > 0)
      .map((target) => String(target.type));
    expect(offending).toEqual([]);
  });

  it('glyphs in Compose controls are Compose icons (the generated drawable, tinted)', async () => {
    const r = await render(<IconButton icon={Icons.Close} label="Close" onPress={noop} />);
    const icon = r.root.find((n) => (n.type as unknown) === 'Icon');
    expect(icon.props.source).toEqual({ uri: expect.stringMatching(/assets\/glyphs\/x\.xml$/) });
    expect(typeof icon.props.tint).toBe('string');
  });

  it("an icon button's host is 48 dp at every size (touches outside a view never reach it); the layout keeps `size`", async () => {
    const r = await render(<IconButton icon={Icons.ChevronLeft} label="Previous" size={36} onPress={noop} />);
    const box = r.root.find((n) => (n.type as unknown) === 'Box');
    expect(box.props.modifiers).toContainEqual({ $type: 'size', width: 48, height: 48 });
    expect(r.root.find((n) => n.props.style?.margin === -6)).toBeDefined();
  });

  it('a Compose control inside a React Native press fails at once (gesture-handler would take its tap)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      render(
        <Card onPress={noop}>
          <Button label="Pay" onPress={noop} />
        </Card>,
      ),
    ).rejects.toThrow(/Button inside a Tappable/);
    errors.mockRestore();
  });

  it('a tappable card keeps its controls beside the press (`actions`)', async () => {
    const calls: string[] = [];
    const r = await render(
      <Card onPress={() => calls.push('card')} actions={<Button label="Add" onPress={() => calls.push('add')} />}>
        <FText>Expenses</FText>
      </Card>,
    );
    const touchable = r.root.find((n) => (n.type as unknown) === 'Touchable');
    expect(touchable.findAll((n) => (n.type as unknown) === 'Button')).toHaveLength(0);
    await act(async () => touchable.props.onPress());
    await act(async () => r.root.find((n) => (n.type as unknown) === 'Button').props.onClick());
    expect(calls).toEqual(['card', 'add']);
  });

  it('a tappable card or row presses through React Native', async () => {
    let pressed = 0;
    const r = await render(
      <>
        <Card onPress={() => (pressed += 1)}>
          <FText>Start fresh</FText>
        </Card>
        <ListRow title="Cash" onPress={() => (pressed += 1)} />
      </>,
    );
    const touchables = r.root.findAll((n) => (n.type as unknown) === 'Touchable');
    expect(touchables).toHaveLength(2);
    for (const t of touchables) await act(async () => t.props.onPress());
    expect(pressed).toBe(2);
  });
});
