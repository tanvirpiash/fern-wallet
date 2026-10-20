/**
 * Texts: `t('key')`, `t('total', amount, currency)`. Placeholders follow Android's `strings.xml` (the texts came from
 * there): `%s` / `%1$s` (string), `%1$d` (integer), `%%`.
 */
import { en, type StringKey } from './en';

export type { StringKey };

const PLACEHOLDER = /%(?:(\d+)\$)?([sd%])/g;

export function t(key: StringKey, ...args: readonly unknown[]): string {
  const text: string = en[key];
  if (args.length === 0) return text;
  let next = 0;
  return text.replace(PLACEHOLDER, (_m, index: string | undefined, kind: string) => {
    if (kind === '%') return '%';
    const arg = args[index != null ? Number(index) - 1 : next++];
    return kind === 'd' ? String(Math.trunc(Number(arg))) : String(arg);
  });
}

/** Whether `key` names a text (for keys that come from data, e.g. a stored id). */
export function isStringKey(key: string): key is StringKey {
  return Object.hasOwn(en, key);
}
