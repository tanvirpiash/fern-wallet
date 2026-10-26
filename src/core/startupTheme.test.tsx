/** The saved theme is read during the app start, so the first frame after the splash screen already has it. */
import { describe, expect, it, vi } from 'vitest';
import { Theme } from '@fern/features/settings/data/settings';
import { useAppContext } from './appContext';
import { startApp } from './startup';

vi.mock('@fern/core/db/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@fern/core/db/database')>()),
  openAppDatabase: vi.fn(),
  queryScalar: vi.fn(async () => 'DARK'),
}));
vi.mock('@fern/core/background/legacyWorkCleanup', () => ({ cleanUpLegacyWork: () => Promise.resolve() }));

describe('app start', () => {
  it('loads the saved theme before it reports started (no light frame after the splash for a dark theme)', async () => {
    expect(useAppContext.getState().theme).toBe(Theme.LIGHT);
    await startApp();
    expect(useAppContext.getState().theme).toBe(Theme.DARK);
  });
});
