import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';
import { openAppDatabase } from '@ivy/core/db/database';
import { type AppStart, useAppStarted } from './startup';

vi.mock('@ivy/core/db/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@ivy/core/db/database')>()),
  openAppDatabase: vi.fn(),
}));
vi.mock('@ivy/core/background/legacyWorkCleanup', () => ({ cleanUpLegacyWork: () => Promise.resolve() }));

async function render(): Promise<{ current: () => AppStart }> {
  let latest!: AppStart;
  function Probe({ onRender }: { onRender: (start: AppStart) => void }): null {
    onRender(useAppStarted());
    return null;
  }
  await act(async () => {
    create(<Probe onRender={(start) => (latest = start)} />);
  });
  return { current: () => latest };
}

describe('useAppStarted', () => {
  it('reports a failed start and starts again on retry', async () => {
    const open = vi.mocked(openAppDatabase);
    open.mockRejectedValueOnce(new Error('disk I/O error'));
    open.mockResolvedValue(undefined as never);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const start = await render();
    const failed = start.current();
    expect(failed.status).toBe('failed');
    if (failed.status !== 'failed') return;
    expect((failed.error as Error).message).toBe('disk I/O error');

    await act(async () => failed.retry());

    expect(start.current().status).toBe('started');
    expect(open).toHaveBeenCalledTimes(2);
  });
});
