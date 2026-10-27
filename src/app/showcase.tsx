import type { ReactNode } from 'react';

/**
 * Fern design-system showcase (dev builds only, guarded in the root layout): `fernwallet://showcase`. A release build
 * doesn't bundle it: Metro folds `__DEV__` to false and drops the `require` before collecting dependencies.
 */
const DesignShowcase: () => ReactNode = __DEV__
  ? (require('@fern/fern/showcase/DesignShowcase') as typeof import('@fern/fern/showcase/DesignShowcase'))
      .DesignShowcase
  : () => null;

export default function ShowcaseRoute(): ReactNode {
  return <DesignShowcase />;
}
