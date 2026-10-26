import { act, create } from 'react-test-renderer';
import { beforeEach, describe, expect, it } from 'vitest';
import { followAppGate, useAppGate } from '@fern/core/appGate';
import { appDataStore } from '@fern/core/storage/jsonStore';
import { routerStub } from '../../../../test/stubs/expo-router';
import { LEGAL_STATEMENTS } from '../logic/disclaimer';
import { useDisclaimerScreen } from './useDisclaimerScreen';

type Screen = ReturnType<typeof useDisclaimerScreen>;

async function render(): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (screen: Screen) => void }): null {
    onRender(useDisclaimerScreen());
    return null;
  }
  await act(async () => {
    create(<Probe onRender={(screen) => (latest = screen)} />);
  });
  return { current: () => latest };
}

describe('useDisclaimerScreen', () => {
  beforeEach(() => {
    routerStub.reset();
    appDataStore.replace({});
    followAppGate();
  });

  it('starts with nothing checked and agree disabled', async () => {
    const screen = await render();
    expect(screen.current().checkboxes).toEqual(LEGAL_STATEMENTS.map((text) => ({ text, checked: false })));
    expect(screen.current().agreeEnabled).toBe(false);
  });

  it('checking one statement keeps agree disabled; checking it again unchecks it', async () => {
    const screen = await render();
    await act(async () => screen.current().toggle(1));
    expect(screen.current().checkboxes.map((c) => c.checked)).toEqual([false, true, false, false]);
    expect(screen.current().agreeEnabled).toBe(false);
    await act(async () => screen.current().toggle(1));
    expect(screen.current().checkboxes.some((c) => c.checked)).toBe(false);
  });

  it('checking all enables agree; accepting stores the flag and the gate moves on (no navigation call)', async () => {
    const screen = await render();
    for (const i of [0, 1, 2, 3]) await act(async () => screen.current().toggle(i));
    expect(screen.current().agreeEnabled).toBe(true);
    expect(useAppGate.getState().disclaimerAccepted).toBe(false);

    await act(async () => screen.current().accept());

    expect(appDataStore.get('disclaimer_accepted')).toBe(true);
    expect(useAppGate.getState().disclaimerAccepted).toBe(true);
    expect(routerStub.calls).toEqual([]);
  });
});
