import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { useEffect } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { RestartOnFocus } from '@ivy/navigation/routing';
import { navigationStub } from './stubs/expo-router';

// Each mount = one "on start" of the screen.
let starts = 0;
function Screen(): null {
  useEffect(() => {
    starts++;
  }, []);
  return null;
}

async function render(): Promise<ReactTestRenderer> {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(
      <RestartOnFocus>
        <Screen />
      </RestartOnFocus>,
    );
  });
  return r;
}

async function setFocused(focused: boolean): Promise<void> {
  await act(async () => navigationStub.setFocused(focused));
}

describe('RestartOnFocus', () => {
  afterEach(() => {
    starts = 0;
    navigationStub.focused = true;
    navigationStub.listeners.clear();
  });

  it('starts a focused screen once and restarts it when it is shown again after being covered', async () => {
    const r = await render();
    expect(starts).toBe(1);
    await setFocused(false);
    expect(starts).toBe(1);
    await setFocused(true);
    expect(starts).toBe(2);
    r.unmount();
  });

  // Run 13 of the CI walk: Onboarding was covered by the Disclaimer before its first focus event, so its "on start"
  // ran hidden and it was never restarted. Kotlin composes only the top screen.
  it("doesn't compose a screen that is covered on its first render until it's shown", async () => {
    navigationStub.focused = false;
    const r = await render();
    expect(r.toJSON()).toBeNull();
    expect(starts).toBe(0);
    await setFocused(true);
    expect(starts).toBe(1);
    await setFocused(false);
    await setFocused(true);
    expect(starts).toBe(2);
    r.unmount();
  });
});
