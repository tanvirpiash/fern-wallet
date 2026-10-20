import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { startHref, useAppGate } from '@ivy/core/appGate';

/** `/` → the disclaimer, onboarding or Main, depending on how far the user got. */
export default function StartRoute(): ReactNode {
  return <Redirect href={startHref(useAppGate())} />;
}
