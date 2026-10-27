/**
 * Overlay decisions that only show on a device: the keyboard (edge-to-edge windows are never resized), touches while
 * a sheet animates out (double taps), dismissing, and overlays hidden by an `OverlayGate`. Sheets and dialogs are
 * Expo UI's Compose views (stubbed as host elements).
 */
import type { ReactElement } from 'react';
import { Keyboard, StyleSheet, TextInput } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Screen } from './navigation';
import { Dialog, OverlayGate, ProgressDialog, Sheet } from './overlays';
import { palettes } from './theme/tokens';
import { sheetStub } from '../../../test/stubs/expo-ui-compose';

vi.mock('react-native-safe-area-context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-native-safe-area-context')>()),
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));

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
/** every open overlay: sheets (Compose ModalBottomSheet), dialogs (Compose AlertDialog / BasicAlertDialog) */
const overlays = (r: ReactTestRenderer): ReactTestInstance[] =>
  r.root.findAll((n) => is(n, 'ModalBottomSheet') || is(n, 'AlertDialog') || is(n, 'BasicAlertDialog'));
/** The sheet's React Native content: the view with the max height inside the Compose sheet. */
const sheetContent = (r: ReactTestRenderer): ReactTestInstance =>
  r.root.find((n) => is(n, 'View') && style(n).maxHeight != null);
const bottomSheets = (r: ReactTestRenderer): ReactTestInstance[] => r.root.findAll((n) => is(n, 'ModalBottomSheet'));

describe('Sheet (Material 3 modal bottom sheet, Expo UI)', () => {
  beforeEach(() => {
    sheetStub.hides = 0;
    sheetStub.pending.length = 0;
  });

  it('its content fits between the keyboard and the status bar (the window keeps the sheet above the keyboard)', async () => {
    const r = await render(
      <Sheet visible onDismiss={() => undefined} title="New account">
        <TextInput />
      </Sheet>,
    );
    // window 891 dp (stub): 92% minus the navigation bar (24) and the drag handle (48)
    expect(style(sheetContent(r)).maxHeight).toBe(Math.round(891 * 0.92) - 24 - 48);
    await act(async () => emit('keyboardDidShow', 300));
    // keyboard 300 + nav bar 24 = 324 covered; max = 891 − 324 − status bar 24 − 8 − drag handle 48
    expect(style(sheetContent(r)).maxHeight).toBe(891 - 324 - 24 - 8 - 48);
    await act(async () => emit('keyboardDidHide', 0));
    expect(style(sheetContent(r)).maxHeight).toBe(Math.round(891 * 0.92) - 24 - 48);
  });

  it('closing plays its exit, taking no touches meanwhile (a double tap on Save saved twice), then unmounts', async () => {
    const sheet = (visible: boolean) => <Sheet visible={visible} onDismiss={() => undefined} title="Edit" />;
    const r = await render(sheet(true));
    expect(sheetContent(r).props.pointerEvents).toBe('auto');
    await act(async () => r.update(sheet(false)));
    expect(sheetStub.hides).toBe(1);
    expect(bottomSheets(r)).toHaveLength(1); // still animating out
    expect(sheetContent(r).props.pointerEvents).toBe('none');
    await act(async () => sheetStub.finishHides());
    expect(bottomSheets(r)).toHaveLength(0);
  });

  it('swipe / back / a tap outside dismiss it once; not while it animates out; not when not dismissible', async () => {
    const onDismiss = vi.fn();
    const r = await render(<Sheet visible onDismiss={onDismiss} />);
    expect(bottomSheets(r)[0]!.props).toMatchObject({
      sheetGesturesEnabled: true,
      properties: { shouldDismissOnBackPress: true, shouldDismissOnClickOutside: true },
    });
    await act(async () => bottomSheets(r)[0]!.props.onDismissRequest());
    expect(onDismiss).toHaveBeenCalledTimes(1);
    // the Compose sheet closed itself; `visible` is still true (the parent may ask first): it shows again
    expect(bottomSheets(r)).toHaveLength(1);

    await act(async () => r.update(<Sheet visible={false} onDismiss={onDismiss} />));
    await act(async () => r.update(<Sheet visible onDismiss={onDismiss} />));
    await act(async () => r.update(<Sheet visible={false} onDismiss={onDismiss} />));
    await act(async () => bottomSheets(r)[0]!.props.onDismissRequest());
    expect(onDismiss).toHaveBeenCalledTimes(1);

    await act(async () => r.update(<Sheet visible dismissible={false} onDismiss={onDismiss} />));
    expect(bottomSheets(r)[0]!.props).toMatchObject({
      sheetGesturesEnabled: false,
      showDragHandle: false,
      properties: { shouldDismissOnBackPress: false, shouldDismissOnClickOutside: false },
    });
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
    expect(style(sheetContent(r)).maxHeight).toBe(891 - 324 - 24 - 8 - 48); // the sheet's own keyboard
    await act(async () => emit('keyboardDidHide', 0));

    // the sheet's window is gone (here: hidden by a gate, which removes it at once): the screen's keyboard again
    await act(async () => r.update(page(true, true)));
    expect(overlays(r)).toHaveLength(0);
    await act(async () => emit('keyboardDidShow', 300));
    expect(style(screenRoot(r)).paddingBottom).toBe(324);
  });
});
