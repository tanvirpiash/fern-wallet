/** Fern components drawn with Expo UI's Material 3 Compose views (stubbed as host elements). */
import { useEffect, useState, type ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, Fab, IconButton } from './actions';
import { BottomNav } from './navigation';
import { Icons } from './icons';
import { ProgressBar, Spinner } from './feedback';
import { SearchField, TextField } from './inputs';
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
  it('the Material palette comes from Fern, never from the wallpaper: seeded from primary, no surface tint', async () => {
    const r = await render(<Button label="Save" onPress={() => undefined} />);
    const host = all(r, 'Host')[0]!;
    expect(host.props.seedColor).toBe(palettes.light.primary);
    expect(host.props.colorOverrides).toMatchObject({
      primary: palettes.light.primary,
      surface: palettes.light.surface,
      surfaceTint: '#00000000',
    });
  });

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
  it('Chip: filter chip when selectable (check while selected), assist chip when removable, a plain label otherwise; × removes, ✎ edits', async () => {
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
    await act(async () => r.update(<Chip label="Food" onRemove={() => calls.push('remove')} />));
    expect(all(r, 'AssistChip')).toHaveLength(1);
    expect(all(r, 'FilterChip')).toHaveLength(0);
    // a chip with nothing to do is a label: Compose chips always click (ripple, read as a button)
    await act(async () => r.update(<Chip label="Food" dot={0xff2e9e6b} />));
    expect(all(r, 'AssistChip')).toHaveLength(0);
    const label = all(r, 'Surface')[0]!;
    expect(label.props.onClick).toBeUndefined();
    expect(label.props.modifiers).toContainEqual({ $type: 'semantics', params: { contentDescription: 'Food' } });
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

describe('Material 3 text fields (controlled over native state)', () => {
  const field = (r: ReactTestRenderer): ReactTestInstance => all(r, 'TextField')[0]!;

  it('starts with `value`, reports typing, takes an outside change (a reset) but not its own text back', async () => {
    const typed: string[] = [];
    const resets: (() => void)[] = [];
    function Title(): ReactElement {
      const [value, setValue] = useState('Lunch');
      useEffect(() => {
        resets.push(() => setValue(''));
      }, []);
      return (
        <TextField
          label="Title"
          value={value}
          onChangeText={(v) => {
            typed.push(v);
            setValue(v);
          }}
        />
      );
    }
    const r = await render(<Title />);
    const text = field(r).props.value as { get(): string; set(v: string): void };
    expect(text.get()).toBe('Lunch');
    // the screen takes the typed text: nothing is written back (the cursor would jump)
    const set = vi.spyOn(text, 'set');
    await act(async () => field(r).props.onValueChange('Lunch!'));
    expect(typed).toEqual(['Lunch!']);
    expect(set).not.toHaveBeenCalled();
    // a reset from outside is written to the field
    await act(async () => resets[0]!());
    expect(set).toHaveBeenCalledWith('');
    expect(text.get()).toBe('');
  });

  it('an edit the screen doesn\'t take (a digits-only field ignoring ".") is undone in the field', async () => {
    function DigitsOnly(): ReactElement {
      const [digits, setDigits] = useState('12');
      return <TextField value={digits} onChangeText={(v) => setDigits(v.replace(/[^0-9]/g, ''))} />;
    }
    const r = await render(<DigitsOnly />);
    const text = field(r).props.value as { get(): string; set(v: string): void };
    // the native field already shows the keystroke when it reports it
    await act(async () => {
      text.set('12.');
      field(r).props.onValueChange('12.');
    });
    expect(text.get()).toBe('12');
    await act(async () => {
      text.set('123');
      field(r).props.onValueChange('123');
    });
    expect(text.get()).toBe('123');
  });

  it('keyboard type, capitalization and the submit action map to Compose; an error shows under the field', async () => {
    const submitted: string[] = [];
    const r = await render(
      <TextField
        value=""
        onChangeText={() => undefined}
        keyboardType="decimal-pad"
        autoCapitalize="words"
        returnKeyType="next"
        onSubmitEditing={() => submitted.push('next')}
        error="Required"
      />,
    );
    expect(field(r).props.keyboardOptions).toEqual({
      keyboardType: 'decimal',
      capitalization: 'words',
      imeAction: 'next',
    });
    expect(field(r).props.isError).toBe(true);
    await act(async () => field(r).props.keyboardActions.onNext('x'));
    expect(submitted).toEqual(['next']);
    expect(all(r, 'TextField.SupportingText')).toHaveLength(1);
  });

  it('SearchField: the clear button empties the field and reports ""', async () => {
    let value = 'cof';
    const r = await render(<SearchField value={value} onChangeText={(v) => (value = v)} />);
    const text = field(r).props.value as { get(): string };
    const clear = all(r, 'TextField.TrailingIcon')[0]!.find((n) => (n.type as unknown) === 'IconButton');
    await act(async () => clear.props.onClick());
    expect(value).toBe('');
    expect(text.get()).toBe('');
  });
});

describe('Material 3 screen structure', () => {
  it('BottomNav: two navigation bar items (the selected one marked) around the center action; a tap selects', async () => {
    let selected = 'home';
    const r = await render(
      <BottomNav
        items={[
          { key: 'home', label: 'Home', icon: Icons.Home },
          { key: 'accounts', label: 'Accounts', icon: Icons.Accounts },
        ]}
        selected="home"
        onSelect={(key) => (selected = key)}
        centerAction={{ icon: Icons.Add, label: 'Add', onPress: () => undefined }}
      />,
    );
    const items = all(r, 'NavigationBarItem');
    expect(items.map((it) => it.props.selected)).toEqual([true, false]);
    await act(async () => items[1]!.props.onClick());
    expect(selected).toBe('accounts');
    // the center action is React Native content between the items
    const bar = all(r, 'NavigationBar')[0]!;
    const name = (c: ReactTestInstance | string): string =>
      typeof c === 'string' ? c : ((c.type as { displayName?: string }).displayName ?? String(c.type));
    expect(bar.children.map(name)).toEqual(['NavigationBarItem', 'RNHostView', 'NavigationBarItem']);
  });
});
