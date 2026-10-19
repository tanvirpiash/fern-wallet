/** `expo-linking` for unit tests (aliased in vitest.config.mts). `parse` mirrors expo-linking's (custom scheme). */
import { subscription } from './host';

export type QueryParams = Record<string, string | undefined | string[]>;
export type ParsedURL = {
  scheme: string | null;
  hostname: string | null;
  path: string | null;
  queryParams: QueryParams | null;
};

export function parse(url: string): ParsedURL {
  const queryParams: QueryParams = {};
  let path: string | null = null;
  let hostname: string | null = null;
  let scheme: string | null = null;
  try {
    const parsed = new URL(url);
    parsed.searchParams.forEach((value, key) => {
      queryParams[key] = value;
    });
    path = parsed.pathname || null;
    hostname = parsed.hostname || null;
    scheme = parsed.protocol || null;
  } catch {
    path = url;
  }
  if (scheme) scheme = scheme.substring(0, scheme.length - 1);
  if (path) {
    path = path.replace(/^\//, '');
    if (path.includes('+')) path = path.substring(path.indexOf('+') + 1);
  }
  return { hostname, path, queryParams, scheme };
}

export function createURL(path: string, _options?: unknown): string {
  return `fernwallet://${path.replace(/^\//, '')}`;
}
export async function openURL(_url: string): Promise<true> {
  return true;
}
export async function canOpenURL(_url: string): Promise<boolean> {
  return true;
}
export async function getInitialURL(): Promise<string | null> {
  return null;
}
export async function openSettings(): Promise<void> {}
export function addEventListener(_type: 'url', _handler: (event: { url: string }) => void) {
  return subscription();
}
