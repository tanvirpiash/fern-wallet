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
import { Button } from './actions';
import { FText } from './primitives';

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

describe('Dialog', () => {
  const dialog = (visible = true) => (
    <Dialog
      visible={visible}
      onDismiss={() => undefined}
      title="Confirm deletion"
      confirmLabel="Delete"
      onConfirm={() => undefined}
    >
      <TextInput />
    </Dialog>
  );
  /** The full-window view that centers the card. */
  const centering = (r: ReactTestRenderer): ReactTestInstance =>
    r.root.find((n) => is(n, 'View') && style(n).justifyContent === 'center' && style(n).position === 'absolute');

  it('centers the card above the keyboard (its text field opened the keyboard over the confirm button)', async () => {
    const r = await render(dialog());
    expect(style(centering(r)).paddingBottom).toBe(24);
    await act(async () => emit('keyboardDidShow', 300));
    expect(style(centering(r)).paddingBottom).toBe(24 + 324);
    await act(async () => emit('keyboardDidHide', 0));
    expect(style(centering(r)).paddingBottom).toBe(24);
  });

  it('takes no touches while it animates out (a double tap confirmed twice)', async () => {
    const r = await render(dialog());
    // the outermost view in the Modal (its gesture-handler root)
    const layer = () => r.root.findAll((n) => is(n, 'GestureHandlerRootView'))[0]!;
    expect(layer().props.pointerEvents).toBe('box-none');
    await act(async () => r.update(dialog(false)));
    expect(layer().props.pointerEvents).toBe('none');
  });
});

describe('gesture-handler in overlay windows', () => {
  it('a sheet and a dialog have their own gesture-handler root inside the Modal (else their buttons get no tap)', async () => {
    const r = await render(
      <>
        <Sheet
          visible
          onDismiss={() => undefined}
          title="Edit"
          footer={<Button label="Save" onPress={() => undefined} />}
        >
          <FText>Body</FText>
        </Sheet>
        <Dialog visible onDismiss={() => undefined} title="Delete?" confirmLabel="Delete" onConfirm={() => undefined} />
      </>,
    );
    const [sheet, dialog] = modals(r);
    for (const modal of [sheet!, dialog!]) {
      const root = modal.findAll((n) => is(n, 'GestureHandlerRootView'));
      expect(root).toHaveLength(1);
      // every pressable of the window is inside it
      const pressables = modal.findAll((n) => is(n, 'Touchable'));
      expect(pressables.length).toBeGreaterThan(0);
      expect(root[0]!.findAll((n) => is(n, 'Touchable'))).toHaveLength(pressables.length);
    }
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
    // no exit animation: the Modal windows leave in the same commit (before the covered screen is frozen)
    const r = await render(tree(false));
    expect(modals(r)).toHaveLength(3);
    await act(async () => r.update(tree(true)));
    expect(modals(r)).toHaveLength(0);
    await act(async () => r.update(tree(false)));
    expect(modals(r)).toHaveLength(3);
    await act(async () => r.update(tree(false, true)));
    expect(modals(r)).toHaveLength(0);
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
