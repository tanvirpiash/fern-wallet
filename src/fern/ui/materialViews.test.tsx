/** Fern components drawn with Expo UI's Material 3 Compose views (stubbed as host elements). */
import type { ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Fab, IconButton } from './actions';
import { Icons } from './icons';
import { ProgressBar, Spinner } from './feedback';
import { Checkbox, Chip, Radio, Segmented, Switch, SwitchRow } from './selection';
import { palettes } from './theme/tokens';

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
const all = (r: ReactTestRenderer, name: string): ReactTestInstance[] =>
  r.root.findAll((n) => (n.type as unknown) === name);

describe('Material 3 views', () => {
  it('Switch: the Compose switch shows the value only; the row keeps the touch and the switch role', async () => {
    let value = false;
    const r = await render(<SwitchRow title="Lock app" value={value} onChange={(v) => (value = v)} />);
    const material = all(r, 'Switch')[0]!;
    expect(material.props.value).toBe(false);
    expect(material.props.onCheckedChange).toBeUndefined();
    const row = r.root.find((n) => n.props.accessibilityRole === 'switch' && typeof n.props.onPress === 'function');
    expect(row.props.accessibilityState).toEqual({ checked: false });
    await act(async () => row.props.onPress());
    expect(value).toBe(true);

    await act(async () => r.update(<Switch value label="Lock app" onChange={() => undefined} />));
    expect(all(r, 'Switch')[0]!.props.value).toBe(true);
    expect(r.root.find((n) => n.props.accessibilityRole === 'switch').props.accessibilityLabel).toBe('Lock app');
  });

  it('Spinner: the Material 3 loading indicator, 48 / 24 dp; a loading button shows the small one', async () => {
    const r = await render(<Spinner />);
    expect(all(r, 'LoadingIndicator')[0]!.props.modifiers).toEqual([{ $type: 'size', width: 48, height: 48 }]);
    await act(async () => r.update(<Button label="Save" onPress={() => undefined} loading />));
    expect(all(r, 'LoadingIndicator')[0]!.props.modifiers).toEqual([{ $type: 'size', width: 22, height: 22 }]);
    expect(all(r, 'Button')[0]!.props.enabled).toBe(false);
  });

  it('Button: the Material 3 kind per variant, the label read; disabled; a press calls onPress', async () => {
    let pressed = 0;
    const kinds = {
      primary: 'Button',
      secondary: 'OutlinedButton',
      tonal: 'FilledTonalButton',
      ghost: 'TextButton',
      danger: 'Button',
    } as const;
    const r = await render(<Button label="Save" onPress={() => pressed++} />);
    for (const [variant, kind] of Object.entries(kinds)) {
      await act(async () =>
        r.update(<Button label="Save" variant={variant as keyof typeof kinds} onPress={() => pressed++} />),
      );
      const button = all(r, kind)[0]!;
      expect(button.props.modifiers).toContainEqual({ $type: 'semantics', params: { contentDescription: 'Save' } });
      expect(button.props.enabled).toBe(true);
      await act(async () => button.props.onClick());
    }
    expect(pressed).toBe(5);
    await act(async () => r.update(<Button label="Save" onPress={() => undefined} disabled />));
    expect(all(r, 'Button')[0]!.props.enabled).toBe(false);
  });

  it('IconButton is read by its label; Fab: extended shows its label', async () => {
    const r = await render(<IconButton icon={Icons.Add} label="Add" variant="tonal" onPress={() => undefined} />);
    expect(all(r, 'FilledTonalIconButton')[0]!.props.modifiers).toContainEqual({
      $type: 'semantics',
      params: { contentDescription: 'Add' },
    });
    await act(async () => r.update(<Fab icon={Icons.Add} label="Add account" extended onPress={() => undefined} />));
    const fab = all(r, 'ExtendedFloatingActionButton')[0]!;
    expect(fab.findAll((n) => (n.type as unknown) === 'Text.Compose')[0]!.props.children).toBe('Add account');
    await act(async () => r.update(<Fab icon={Icons.Add} label="Add" onPress={() => undefined} />));
    expect(all(r, 'FloatingActionButton')[0]!.props.modifiers).toContainEqual({
      $type: 'semantics',
      params: { contentDescription: 'Add' },
    });
  });
});

describe('snackbars', () => {
  it('showToast shows a Material 3 snackbar while the host is mounted, an Android toast otherwise', async () => {
    const { ToastAndroid } = await import('react-native');
    const { showToast } = await import('@fern/core/toast');
    const { snackbarStub } = await import('../../../test/stubs/expo-ui-compose');
    const { Snackbars } = await import('./snackbars');
    const toast = vi.spyOn(ToastAndroid, 'show');
    snackbarStub.shown.length = 0;
    const r = await render(<Snackbars />);
    showToast('Saved');
    await act(async () => undefined);
    expect(snackbarStub.shown).toEqual(['Saved']);
    expect(toast).not.toHaveBeenCalled();
    await act(async () => r.unmount());
    renderer = null;
    showToast('Later');
    expect(toast).toHaveBeenCalledWith('Later', ToastAndroid.LONG);
    expect(snackbarStub.shown).toEqual(['Saved']);
  });
});

describe('Material 3 controls', () => {
  it('Chip: filter chip when selectable (check while selected), assist chip otherwise; × removes, ✎ edits', async () => {
    const calls: string[] = [];
    const r = await render(
      <Chip
        label="#food"
        icon={Icons.Tag}
        selected
        onPress={() => calls.push('press')}
        onEdit={() => calls.push('edit')}
      />,
    );
    const chip = all(r, 'FilterChip')[0]!;
    expect(chip.props.selected).toBe(true);
    await act(async () => chip.props.onClick());
    const edit = all(r, 'Box')[0]!;
    expect(edit.props.modifiers).toContainEqual({ $type: 'semantics', params: { contentDescription: 'Edit #food' } });
    await act(async () =>
      (edit.props.modifiers as { $type: string; handler?: () => void }[]).find((m) => m.$type === 'clickable')!
        .handler!(),
    );
    expect(calls).toEqual(['press', 'edit']);
    await act(async () => r.update(<Chip label="Food" />));
    expect(all(r, 'AssistChip')).toHaveLength(1);
    expect(all(r, 'FilterChip')).toHaveLength(0);
  });

  it('Segmented: one button per option, the chosen one selected; a tap chooses', async () => {
    let value = 'a';
    const r = await render(
      <Segmented
        value="a"
        onChange={(v) => (value = v)}
        options={[
          { value: 'a', label: 'Expense' },
          { value: 'b', label: 'Income' },
        ]}
      />,
    );
    const buttons = all(r, 'SegmentedButton');
    expect(buttons.map((b) => b.props.selected)).toEqual([true, false]);
    await act(async () => buttons[1]!.props.onClick());
    expect(value).toBe('b');
  });

  it('Checkbox / Radio show Material 3 controls; ProgressBar: a linear indicator, danger when over', async () => {
    const r = await render(<Checkbox checked label="Agree" onChange={() => undefined} />);
    expect(all(r, 'Checkbox')[0]!.props.value).toBe(true);
    expect(all(r, 'Checkbox')[0]!.props.onCheckedChange).toBeUndefined();
    expect(r.root.find((n) => n.props.accessibilityRole === 'checkbox').props.accessibilityState).toEqual({
      checked: true,
    });
    await act(async () => r.update(<Radio selected />));
    expect(all(r, 'RadioButton')[0]!.props.selected).toBe(true);
    await act(async () => r.update(<ProgressBar progress={1.3} />));
    const bar = all(r, 'LinearProgressIndicator')[0]!;
    expect(bar.props.progress).toBe(1);
    expect(bar.props.color).toBe(palettes.light.danger);
  });
});
