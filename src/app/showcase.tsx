import type { ReactNode } from 'react';
import { DesignShowcase } from '@fern/fern/showcase/DesignShowcase';

/** Fern design-system showcase (dev builds only, guarded in the root layout): `fernwallet://showcase`. */
export default function ShowcaseRoute(): ReactNode {
  return <DesignShowcase />;
}
