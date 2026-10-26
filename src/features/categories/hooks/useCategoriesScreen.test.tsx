/** The categories reorder shows the new order before it is saved: a failed save goes back to the stored order. */
import { QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeInMemoryDatabase, openInMemoryDatabase } from '../../../../test/db/inMemoryDb';
import { queryClient } from '@fern/core/query';
import { save } from '../data/categories';
import * as categoryActions from '../logic/categoryActions';
import { useCategoriesScreen } from './useCategoriesScreen';

type Screen = ReturnType<typeof useCategoriesScreen>;

let renderer: ReactTestRenderer | null = null;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(): Promise<{ current: () => Screen }> {
  let latest!: Screen;
  function Probe({ onRender }: { onRender: (state: Screen) => void }): null {
    onRender(useCategoriesScreen());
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

const names = (screen: { current: () => Screen }) => screen.current().categories.map((it) => it.category.name);

describe('useCategoriesScreen', () => {
  beforeEach(async () => {
    await openInMemoryDatabase();
    for (const [i, name] of ['Food', 'Rent', 'Fun'].entries()) {
      await save({ id: `c${i}`, name, color: 0, icon: null, orderNum: i, isSynced: false, isDeleted: false });
    }
  });
  afterEach(async () => {
    await act(async () => renderer?.unmount());
    renderer = null;
    queryClient.clear();
    closeInMemoryDatabase();
    vi.restoreAllMocks();
  });

  it('a reorder that fails to save shows the stored order again', async () => {
    const screen = await render();
    await vi.waitFor(() => expect(names(screen)).toEqual(['Food', 'Rent', 'Fun']));
    vi.spyOn(categoryActions, 'reorderCategories').mockRejectedValueOnce(new Error('disk full'));

    const reversed = screen.current().categories.toReversed();
    await act(async () => {
      await expect(screen.current().saveOrder(reversed)).rejects.toThrow('disk full');
    });
    await vi.waitFor(() => expect(names(screen)).toEqual(['Food', 'Rent', 'Fun']));
  });
});
