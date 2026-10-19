import type { ReactNode } from 'react';
import { CategoriesScreen } from '@ivy/fern/screens/edit/CategoriesScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function CategoriesRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <CategoriesScreen />
    </RestartOnFocus>
  );
}
