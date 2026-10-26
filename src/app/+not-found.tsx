import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

/** A path no route matches (e.g. an old link): the start (index decides between disclaimer, onboarding and Main). */
export default function NotFound(): ReactNode {
  return <Redirect href="/" />;
}
