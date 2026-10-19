/** `@react-native-google-signin/google-signin` for unit tests (aliased in vitest.config.mts): the user cancels. */
export const GoogleSignin = {
  configure: (_options?: unknown) => {},
  hasPlayServices: async (_options?: unknown) => true,
  signIn: async (_options?: unknown) => ({ type: 'cancelled' as const, data: null }),
  signInSilently: async () => ({ type: 'noSavedCredentialFound' as const, data: null }),
  getTokens: async () => ({ idToken: '', accessToken: '' }),
  clearCachedAccessToken: async (_token: string) => null,
  signOut: async () => null,
  revokeAccess: async () => null,
  hasPreviousSignIn: () => false,
  getCurrentUser: () => null,
};
