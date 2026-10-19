import { LazyListState } from '@ivy/compose/foundation/lazy';
import { DisposableEffect, rememberSaveable } from '@ivy/compose/runtime';

/**
 * Static field, contains all scroll values
 */
const saveMap = new Map<string, KeyParams>();

// @Immutable
interface KeyParams {
  readonly params: string;
  readonly index: number;
  readonly scrollOffset: number;
}

function KeyParams(p: Omit<KeyParams, 'params'> & { params?: string }): KeyParams {
  return { params: '', ...p };
}

/**
 * Save scroll state on all time.
 * @param key value for comparing screen
 * @param params arguments for find different between equals screen
 * @param initialFirstVisibleItemIndex see [LazyListState.firstVisibleItemIndex]
 * @param initialFirstVisibleItemScrollOffset see [LazyListState.firstVisibleItemScrollOffset]
 */
export function rememberScrollPositionListState(
  key: string,
  params = '',
  initialFirstVisibleItemIndex = 0,
  initialFirstVisibleItemScrollOffset = 0,
): LazyListState {
  // NOTE(port): `rememberSaveable(saver = LazyListState.Saver)` -> `rememberSaveable` (no process-death restore in RN).
  const scrollState = rememberSaveable(() => {
    let savedValue = saveMap.get(key) ?? null;
    if (savedValue?.params !== params) savedValue = null;
    const savedIndex = savedValue?.index ?? initialFirstVisibleItemIndex;
    const savedOffset = savedValue?.scrollOffset ?? initialFirstVisibleItemScrollOffset;
    return new LazyListState(savedIndex, savedOffset);
  });
  DisposableEffect([], () => {
    return () => {
      const lastIndex = scrollState.firstVisibleItemIndex;
      const lastOffset = scrollState.firstVisibleItemScrollOffset;
      saveMap.set(key, KeyParams({ params, index: lastIndex, scrollOffset: lastOffset }));
    };
  });
  return scrollState;
}
