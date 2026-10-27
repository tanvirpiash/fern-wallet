/** Fern components drawn with Expo UI's Material 3 Compose views (stubbed as host elements). */
import type { ReactElement } from 'react';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './actions';
import { Spinner } from './feedback';
import { Switch, SwitchRow } from './selection';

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
    expect(all(r, 'LoadingIndicator')[0]!.props.modifiers).toEqual([{ $type: 'size', width: 24, height: 24 }]);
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
