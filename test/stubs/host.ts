/**
 * Host-component factory shared by the React Native stubs (`react-native`, `react-native-svg`, …).
 * A stubbed component renders a host element named after it (`<View>` → `'View'`), so react-test-renderer trees stay
 * readable (`root.findAllByType('View')`) without the native view managers.
 */
import { createElement, type ReactNode } from 'react';

type HostProps = { children?: ReactNode } & Record<string, unknown>;

export function host(name: string): (props: HostProps) => ReactNode {
  const Component = (props: HostProps) => createElement(name, props, props.children);
  Component.displayName = name;
  return Component;
}

/** A provider / wrapper that only renders its children. */
export function passThrough(name: string): (props: HostProps) => ReactNode {
  const Component = (props: HostProps) => props.children ?? null;
  Component.displayName = name;
  return Component;
}

/** A component that renders nothing (status bar, native pickers, …). */
export function nothing(name: string): (props: HostProps) => ReactNode {
  const Component = (_props: HostProps) => null;
  Component.displayName = name;
  return Component;
}

/** `{ remove() }` subscription returned by the stubbed event emitters. */
export function subscription(): { remove: () => void } {
  return { remove: () => {} };
}
