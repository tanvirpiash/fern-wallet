import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import { DataObserver } from '../../DataObserver';
import { RepositoryMemoFactory } from '../RepositoryMemo';

/** @VisibleForTesting */
export function fakeRepositoryMemoFactory(): RepositoryMemoFactory {
  return new RepositoryMemoFactory(
    /* dataObserver = */ new DataObserver(),
    /* dispatchers = */ TestDispatchersProvider,
  );
}
