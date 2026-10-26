import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { backHandlerStub } from '../../test/stubs/react-native';
import { useHoldBack } from './routing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

describe('useHoldBack', () => {
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
  });

  it('ignores hardware back while the work runs (a delete can not pop two screens), then lets it through', async () => {
    let holdBack!: ReturnType<typeof useHoldBack>;
    function Probe({ onRender }: { onRender: (hold: ReturnType<typeof useHoldBack>) => void }): null {
      onRender(useHoldBack());
      return null;
    }
    await act(async () => {
      renderer = create(<Probe onRender={(hold) => (holdBack = hold)} />);
    });
    expect(backHandlerStub.press()).toBe(false);

    let finish!: () => void;
    const work = holdBack(new Promise<void>((resolve) => (finish = resolve)));
    expect(backHandlerStub.press()).toBe(true);
    finish();
    await work;
    expect(backHandlerStub.press()).toBe(false);

    // a failing delete releases back too
    await expect(holdBack(Promise.reject(new Error('locked')))).rejects.toThrow('locked');
    expect(backHandlerStub.press()).toBe(false);
  });
});
