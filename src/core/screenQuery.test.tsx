import { QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { focusStub } from '../../test/stubs/expo-router';
import { queryClient } from './query';
import { useScreenQuery } from './screenQuery';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let renderer: ReactTestRenderer | null = null;

describe('useScreenQuery', () => {
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    focusStub.focused = true;
    queryClient.clear();
  });

  it('a covered screen does not refetch on a write; it refetches once when it shows again', async () => {
    const load = vi.fn(async () => 'data');
    function Probe(): null {
      useScreenQuery({ queryKey: ['screen-query-test'], meta: { tables: ['accounts'] }, queryFn: load });
      return null;
    }
    await act(async () => {
      renderer = create(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      );
    });
    expect(load).toHaveBeenCalledTimes(1);

    // another screen on top: writes only mark the data stale
    focusStub.focused = false;
    await act(async () =>
      renderer!.update(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      ),
    );
    await act(async () => queryClient.invalidateQueries({ queryKey: ['screen-query-test'] }));
    await act(async () => queryClient.invalidateQueries({ queryKey: ['screen-query-test'] }));
    expect(load).toHaveBeenCalledTimes(1);

    // back on this screen
    focusStub.focused = true;
    await act(async () =>
      renderer!.update(
        <QueryClientProvider client={queryClient}>
          <Probe />
        </QueryClientProvider>,
      ),
    );
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });

  it('a screen hidden longer than gcTime shows its data when back (no load from nothing), then refetches', async () => {
    let n = 0;
    const seen: (string | undefined)[] = [];
    function Probe(): null {
      const { data } = useScreenQuery({
        queryKey: ['screen-query-gc'],
        meta: { tables: ['accounts'] },
        queryFn: async () => `data ${++n}`,
        gcTime: 10,
      });
      seen.push(data);
      return null;
    }
    // a new element each time: the same one would skip the update
    const ui = () => (
      <QueryClientProvider client={queryClient}>
        <Probe />
      </QueryClientProvider>
    );
    await act(async () => {
      renderer = create(ui());
    });
    await vi.waitFor(() => expect(seen.at(-1)).toBe('data 1'));
    focusStub.focused = false;
    await act(async () => renderer!.update(ui()));
    // nothing observes the query any more: it is removed
    await vi.waitFor(() => expect(queryClient.getQueryCache().find({ queryKey: ['screen-query-gc'] })).toBeUndefined());
    seen.length = 0;
    focusStub.focused = true;
    await act(async () => renderer!.update(ui()));
    await vi.waitFor(() => expect(seen.at(-1)).toBe('data 2'));
    expect(seen).not.toContain(undefined);
  });
});
