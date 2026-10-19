import type { ReactNode } from 'react';
import { AttributionsScreenImpl } from '@ivy/fern/screens/misc/AttributionsScreen';
import { RestartOnFocus } from '@ivy/navigation/routing';

export default function AttributionsRoute(): ReactNode {
  return (
    <RestartOnFocus>
      <AttributionsScreenImpl />
    </RestartOnFocus>
  );
}
