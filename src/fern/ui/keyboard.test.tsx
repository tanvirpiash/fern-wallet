import { Keyboard } from 'react-native';
import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { useKeyboardInset } from './keyboard';

vi.mock('react-native-safe-area-context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-native-safe-area-context')>()),
  useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('useKeyboardInset', () => {
  it('is the keyboard height plus the navigation bar while shown, 0 when hidden', async () => {
    const handlers = new Map<string, (e: { endCoordinates: { height: number } }) => void>();
    vi.spyOn(Keyboard, 'addListener').mockImplementation(((type: string, handler: never) => {
      handlers.set(type, handler);
      return { remove: () => handlers.delete(type) };
    }) as never);

    let inset = -1;
    function Probe({ onRender }: { onRender: (value: number) => void }): null {
      onRender(useKeyboardInset());
      return null;
    }
    await act(async () => {
      create(<Probe onRender={(value) => (inset = value)} />);
    });
    expect(inset).toBe(0);

    await act(async () => handlers.get('keyboardDidShow')?.({ endCoordinates: { height: 300 } }));
    expect(inset).toBe(324);

    await act(async () => handlers.get('keyboardDidHide')?.({ endCoordinates: { height: 0 } }));
    expect(inset).toBe(0);
  });
});
