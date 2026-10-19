import type { ReactNode } from 'react';
import { RootActivityHost } from '@ivy/wallet/RootActivity';

/** The app root: the ported `RootActivity` window (see src/wallet/RootActivity.tsx). */
export default function App(): ReactNode {
  return <RootActivityHost />;
}
