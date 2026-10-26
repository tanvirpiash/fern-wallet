/**
 * Connect asks for Google's consent once per tap: an account that signs in without allowing Drive access is signed
 * out instead of being asked again at once (that reopened the consent UI until the user cancelled).
 */
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '@fern/core/query';
import { useDriveBackupScreen } from './useDriveBackupScreen';

type Screen = ReturnType<typeof useDriveBackupScreen>;

let renderer: ReactTestRenderer | null = null;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (state: Screen) => void }): null {
    onRender(useDriveBackupScreen());
    return null;
  }
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <Probe onRender={(state) => (latest = state)} />
      </QueryClientProvider>,
    );
  });
  return { current: () => latest };
}

/** A signed-in account that didn't tick "See, create and delete its own configuration data in your Google Drive". */
const withoutDriveScope = {
  type: 'success' as const,
  data: {
    user: { id: 'u-1', email: 'user@example.com', name: null, givenName: null, familyName: null, photo: null },
    scopes: ['email', 'profile'],
    idToken: null,
    serverAuthCode: null,
  },
};

describe('useDriveBackupScreen connect', () => {
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    vi.restoreAllMocks();
  });

  it('asks for consent once and signs out an account that left Drive access unticked', async () => {
    vi.spyOn(GoogleSignin, 'signInSilently').mockResolvedValue(withoutDriveScope as never);
    const signIn = vi.spyOn(GoogleSignin, 'signIn').mockResolvedValue(withoutDriveScope as never);
    const signOut = vi.spyOn(GoogleSignin, 'signOut');
    const screen = await render();

    await act(async () => {
      screen.current().connect();
      await vi.waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    });

    expect(signIn).toHaveBeenCalledTimes(1);
    expect(screen.current().busy).toBe(false);
    expect(screen.current().connection.kind).toBe('disconnected');
  });
});
