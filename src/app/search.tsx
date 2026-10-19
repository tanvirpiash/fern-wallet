import type { ReactNode } from 'react';
import { SearchScreen } from '@ivy/fern/screens/misc/SearchScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function SearchRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <SearchScreen />
    </RestartOnFocus>
  );
}
