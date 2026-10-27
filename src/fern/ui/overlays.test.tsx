/**
 * Overlay layout and interaction decisions that only show on a device: the keyboard (edge-to-edge windows are never
 * resized), touches while an overlay animates out (double taps) and overlays hidden by an `OverlayGate`.
 */
import type { ReactElement } from 'react';
import { Keyboard, StyleSheet, TextInput } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Screen } from './navigation';
import { Dialog, OverlayGate, ProgressDialog, Sheet } from './overlays';
import { palettes } from './theme/tokens';

vi.mock('react-native-safe-area-context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-native-safe-area-context')>()),
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));

// Exit animations never finish here (the stub finishes them at once): a closed overlay stays mounted, as it does
// while it animates out on a device.
vi.mock('react-native-reanimated', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-native-reanimated')>();
  return { ...original, withTiming: <T,>(toValue: T) => toValue };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type KeyboardHandler = (e: { endCoordinates: { height: number } }) => void;
const handlers = new Map<string, Set<KeyboardHandler>>();
const emit = (type: string, height: number): void =>
  handlers.get(type)?.forEach((h) => h({ endCoordinates: { height } }));
let renderer: ReactTestRenderer | null = null;

beforeEach(() => {
  handlers.clear();
  vi.spyOn(Keyboard, 'addListener').mockImplementation(((type: string, handler: KeyboardHandler) => {
    const set = handlers.get(type) ?? new Set<KeyboardHandler>();
    set.add(handler);
    handlers.set(type, set);
    return { remove: () => set.delete(handler) };
  }) as never);
});
afterEach(async () => {
  await act(async () => renderer?.unmount());
  renderer = null;
  vi.restoreAllMocks();
});

async function render(node: ReactElement): Promise<ReactTestRenderer> {
  await act(async () => {
    renderer = create(node);
  });
  return renderer!;
}

/** host elements of the stubs are named after the component (`'View'`, `'Modal'`, …) */
const is = (node: ReactTestInstance, name: string): boolean => (node.type as unknown) === name;
const style = (node: ReactTestInstance): Record<string, unknown> => StyleSheet.flatten(node.props.style);
const modals = (r: ReactTestRenderer): ReactTestInstance[] => r.root.findAll((n) => is(n, 'Modal'));
/** every open overlay: sheets (Modal), dialogs (Compose AlertDialog / BasicAlertDialog) */
const overlays = (r: ReactTestRenderer): ReactTestInstance[] =>
  r.root.findAll((n) => is(n, 'Modal') || is(n, 'AlertDialog') || is(n, 'BasicAlertDialog'));
/** The sheet's panel: the absolutely positioned view with the max height. */
const sheetPanel = (r: ReactTestRenderer): ReactTestInstance =>
  r.root.find((n) => is(n, 'Animated.View') && style(n).maxHeight != null);

describe('Sheet', () => {
  it('sits on the keyboard and fits between it and the status bar', async () => {
    const r = await render(
      <Sheet visible onDismiss={() => undefined} title="New account">
        <TextInput />
      </Sheet>,
    );
    // window 891 dp (stub): 92% while the keyboard is hidden
    expect(style(sheetPanel(r))).toMatchObject({ bottom: 0, maxHeight: Math.round(891 * 0.92) });

    await act(async () => emit('keyboardDidShow', 300));
    // keyboard 300 + nav bar 24 = 324 covered; max = 891 − 324 − status bar 24 − 8
    expect(style(sheetPanel(r))).toMatchObject({ bottom: 324, maxHeight: 891 - 324 - 24 - 8 });

    await act(async () => emit('keyboardDidHide', 0));
    expect(style(sheetPanel(r))).toMatchObject({ bottom: 0 });
  });

  it('takes no touches while it animates out (a double tap on Save saved twice)', async () => {
    const sheet = (visible: boolean) => <Sheet visible={visible} onDismiss={() => undefined} title="Edit" />;
    const r = await render(sheet(true));
    const root = () => r.root.find((n) => is(n, 'GestureHandlerRootView'));
    expect(root().props.pointerEvents).toBe('auto');
    await act(async () => r.update(sheet(false)));
    expect(modals(r)).toHaveLength(1); // still animating out
    expect(root().props.pointerEvents).toBe('none');
  });

  it('hardware back while it animates out does not dismiss again', async () => {
    const onDismiss = vi.fn();
    const r = await render(<Sheet visible onDismiss={onDismiss} />);
    await act(async () => r.update(<Sheet visible={false} onDismiss={onDismiss} />));
    await act(async () => modals(r)[0]!.props.onRequestClose());
    expect(onDismiss).not.toHaveBeenCalled();
  });
});

describe('Dialog (Material 3, Expo UI)', () => {
  const calls: string[] = [];
  const dialog = (props: Partial<Parameters<typeof Dialog>[0]> = {}) => (
    <Dialog
      visible
      onDismiss={() => calls.push('dismiss')}
      title="Confirm deletion"
      message="Delete the account?"
      confirmLabel="Delete"
      onConfirm={() => calls.push('confirm')}
      destructive
      {...props}
    />
  );
  const button = (r: ReactTestRenderer, slot: string): ReactTestInstance =>
    r.root.find((n) => is(n, slot)).find((n) => is(n, 'TextButton'));
  const texts = (r: ReactTestRenderer): string[] =>
    r.root.findAll((n) => is(n, 'Text.Compose')).map((n) => String(n.props.children));
  beforeEach(() => {
    calls.length = 0;
  });

  it('title, message, a red confirm for deletes and cancel; back / a tap outside dismiss it; closed: nothing', async () => {
    const r = await render(dialog());
    expect(texts(r)).toEqual(['Confirm deletion', 'Delete the account?', 'Delete', 'Cancel']);
    expect(button(r, 'AlertDialog.ConfirmButton').props.colors.contentColor).toBe(palettes.light.danger);
    await act(async () => button(r, 'AlertDialog.ConfirmButton').props.onClick());
    await act(async () => button(r, 'AlertDialog.DismissButton').props.onClick());
    await act(async () => r.root.find((n) => is(n, 'AlertDialog')).props.onDismissRequest());
    expect(calls).toEqual(['confirm', 'dismiss', 'dismiss']);
    await act(async () => r.update(dialog({ visible: false })));
    expect(r.root.findAll((n) => is(n, 'AlertDialog'))).toHaveLength(0);
  });

  it('a form inside (type the name to delete) is React Native content in the dialog; confirm waits; loading', async () => {
    const r = await render(dialog({ children: <TextInput />, confirmDisabled: true }));
    const host = r.root.find((n) => is(n, 'RNHostView'));
    expect(host.findAll((n) => is(n, 'TextInput'))).toHaveLength(1);
    expect(host.findAll((n) => is(n, 'Text') && n.props.children === 'Delete the account?')).toHaveLength(1);
    expect(button(r, 'AlertDialog.ConfirmButton').props.enabled).toBe(false);
    await act(async () => r.update(dialog({ children: <TextInput />, loading: true })));
    expect(button(r, 'AlertDialog.ConfirmButton').props.enabled).toBe(false);
    expect(button(r, 'AlertDialog.ConfirmButton').findAll((n) => is(n, 'LoadingIndicator'))).toHaveLength(1);
  });

  it('ProgressDialog: no buttons, a tap outside never closes it, back only with onRequestClose', async () => {
    const back: string[] = [];
    const r = await render(<ProgressDialog visible title="Exporting" message="Please wait" />);
    const basic = () => r.root.find((n) => is(n, 'BasicAlertDialog'));
    expect(basic().props.properties).toEqual({ dismissOnBackPress: false, dismissOnClickOutside: false });
    expect(r.root.findAll((n) => is(n, 'TextButton'))).toHaveLength(0);
    expect(r.root.findAll((n) => is(n, 'LoadingIndicator'))).toHaveLength(1);
    await act(async () =>
      r.update(<ProgressDialog visible title="Exporting" onRequestClose={() => back.push('back')} />),
    );
    expect(basic().props.properties.dismissOnBackPress).toBe(true);
    await act(async () => basic().props.onDismissRequest());
    expect(back).toEqual(['back']);
  });
});

describe('OverlayGate', () => {
  const tree = (hidden: boolean, inner = false) => (
    <OverlayGate hidden={hidden}>
      <OverlayGate hidden={inner}>
        <Sheet visible onDismiss={() => undefined} title="New account" />
        <Dialog visible onDismiss={() => undefined} title="Delete?" confirmLabel="Delete" onConfirm={() => undefined} />
        <ProgressDialog visible title="Working" />
      </OverlayGate>
    </OverlayGate>
  );

  it('hides open sheets and dialogs (app locked / screen covered) and shows them again; gates nest', async () => {
    // no exit animation: the windows leave in the same commit (before the covered screen is frozen)
    const r = await render(tree(false));
    expect(overlays(r)).toHaveLength(3);
    await act(async () => r.update(tree(true)));
    expect(overlays(r)).toHaveLength(0);
    await act(async () => r.update(tree(false)));
    expect(overlays(r)).toHaveLength(3);
    await act(async () => r.update(tree(false, true)));
    expect(overlays(r)).toHaveLength(0);
  });
});

describe('Screen under an overlay', () => {
  const page = (sheetOpen: boolean, gated = false) => (
    <OverlayGate hidden={gated}>
      <Screen footer={<TextInput />}>
        <TextInput />
        <Sheet visible={sheetOpen} onDismiss={() => undefined} title="Description">
          <TextInput />
        </Sheet>
      </Screen>
    </OverlayGate>
  );
  /** the Screen's root view (the first view that pads its bottom for the keyboard) */
  const screenRoot = (r: ReactTestRenderer): ReactTestInstance =>
    r.root.findAll((n) => is(n, 'View') && style(n).flex === 1 && style(n).paddingBottom != null)[0]!;

  it("makes room for its own keyboard, not for a sheet's (it jumped up behind the scrim)", async () => {
    const r = await render(page(false));
    await act(async () => emit('keyboardDidShow', 300));
    expect(style(screenRoot(r)).paddingBottom).toBe(324);
    await act(async () => emit('keyboardDidHide', 0));

    await act(async () => r.update(page(true)));
    await act(async () => emit('keyboardDidShow', 300));
    expect(style(screenRoot(r)).paddingBottom).toBe(0);
    expect(style(sheetPanel(r)).bottom).toBe(324); // the sheet sits on it
    await act(async () => emit('keyboardDidHide', 0));

    // the sheet's window is gone (here: hidden by a gate, which removes it at once): the screen's keyboard again
    await act(async () => r.update(page(true, true)));
    expect(modals(r)).toHaveLength(0);
    await act(async () => emit('keyboardDidShow', 300));
    expect(style(screenRoot(r)).paddingBottom).toBe(324);
  });
});
