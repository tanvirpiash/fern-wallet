// UI: not ported 1:1 (Fresh UI) — the legacy modal UI was deleted in iteration 6; only the data types the ViewModels
// and Fern screens use are kept (see docs/porting/STATUS.md "Fresh UI").
import { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export interface AccountModalData {
  readonly account: Account | null;
  readonly baseCurrency: string;
  readonly balance: number;
  readonly adjustBalanceMode: boolean;
  readonly forceNonZeroBalance: boolean;
  readonly autoFocusKeyboard: boolean;
  readonly id: UUID;
}

/** @deprecated Old design system. Use `:ivy-design` and Material3 */
export function AccountModalData(
  p: Omit<AccountModalData, 'adjustBalanceMode' | 'forceNonZeroBalance' | 'autoFocusKeyboard' | 'id'> & {
    adjustBalanceMode?: boolean;
    forceNonZeroBalance?: boolean;
    autoFocusKeyboard?: boolean;
    id?: UUID;
  },
): AccountModalData {
  return {
    adjustBalanceMode: false,
    forceNonZeroBalance: false,
    autoFocusKeyboard: true,
    id: UUID.randomUUID(),
    ...p,
  };
}
