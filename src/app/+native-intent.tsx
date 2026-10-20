/**
 * System links → app routes (launch links and links received while running):
 * - `fernwallet://add-transaction?add_transaction_type_extra=EXPENSE` (launcher shortcuts, Quick Settings tile) →
 *   `/edit-transaction?type=EXPENSE` (Main stays below it: the root layout's anchor);
 * - `fernwallet://root` (notification taps) → `/`;
 * - anything else is routed as is (`fernwallet://showcase` in dev builds).
 * Screens behind the disclaimer / onboarding stay unreachable until those are done (root layout guards).
 * Parsed by hand: React Native's `URL` doesn't implement every accessor.
 */
const TRANSACTION_TYPES = new Set(['INCOME', 'EXPENSE', 'TRANSFER']);
const LINK = /^(?:[a-z][a-z0-9+.-]*:\/\/)?\/?([^?#]*)(?:\?([^#]*))?/i;

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const m = LINK.exec(path);
  if (m == null) return '/';
  const route = (m[1] ?? '').replace(/\/+$/, '');
  const query = new Map(
    (m[2] ?? '')
      .split('&')
      .filter(Boolean)
      .map((pair) => {
        const [k = '', v = ''] = pair.split('=');
        return [decodeURIComponent(k), decodeURIComponent(v)] as const;
      }),
  );
  if (route === 'add-transaction') {
    const type = query.get('add_transaction_type_extra');
    return type != null && TRANSACTION_TYPES.has(type) ? `/edit-transaction?type=${type}` : '/';
  }
  if (route === 'root' || route === '') return '/';
  return path;
}
