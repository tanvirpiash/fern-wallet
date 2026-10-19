/**
 * Shared helpers for the Fern domain components: time services, account normalisation, form sessions and the
 * navigation targets the Kotlin list items used.
 */
import { useState } from 'react';
import type { Transaction } from '@ivy/base/legacy/Transaction';
import { TimeConverter } from '@ivy/base/time/TimeConverter';
import { TimeProvider } from '@ivy/base/time/TimeProvider';
import type { Account as DomainAccount } from '@ivy/data/model/Account';
import { appRuntime } from '@ivy/di/AppRuntime';
import type { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { Navigation } from '@ivy/navigation/Navigation';
import { EditTransactionScreen, TransactionsScreen } from '@ivy/navigation/Screens';
import { TimeFormatter } from '@ivy/ui/time/TimeFormatter';

// ---------------------------------------------------------------- time services

export interface TimeServices {
  readonly converter: TimeConverter;
  readonly provider: TimeProvider;
  readonly formatter: TimeFormatter;
}

let cachedTime: TimeServices | null = null;

/**
 * The app's `TimeConverter` / `TimeProvider` / `TimeFormatter` singletons (resolved once from the app runtime). The
 * Kotlin list items read them from `LocalTime*` composition locals, which belong to the frozen legacy design layer.
 */
export function timeServices(): TimeServices {
  if (cachedTime == null) {
    const rt = appRuntime();
    cachedTime = {
      converter: rt.runSync(TimeConverter.Tag) as TimeConverter,
      provider: rt.runSync(TimeProvider.Tag) as TimeProvider,
      formatter: rt.runSync(TimeFormatter.Tag) as TimeFormatter,
    };
  }
  return cachedTime;
}

// ---------------------------------------------------------------- accounts

/** Either account model: legacy `Account` (transactions, pickers, loans) or domain `Account` (`AccountData`). */
export type AnyAccount = Account | DomainAccount;

/** The display fields of an account, whichever model it comes from. */
export interface AccountInfo {
  readonly id: UUID;
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  /** null for a legacy account without its own currency (= base currency) */
  readonly currency: string | null;
  readonly includeInBalance: boolean;
}

function isDomainAccount(a: AnyAccount): a is DomainAccount {
  return 'asset' in a;
}

export function accountInfo(a: AnyAccount): AccountInfo {
  if (isDomainAccount(a)) {
    return {
      id: a.id.value,
      name: a.name.value,
      color: a.color.value,
      icon: a.icon?.id ?? null,
      currency: a.asset.code,
      includeInBalance: a.includeInBalance,
    };
  }
  return {
    id: a.id,
    name: a.name,
    color: a.color,
    icon: a.icon,
    currency: a.currency,
    includeInBalance: a.includeInBalance,
  };
}

// ---------------------------------------------------------------- sheets

/**
 * A counter that increases every time `visible` turns true. Key a sheet's form with it so every opening starts from
 * the props (the Kotlin modals did `remember(modal) { … }`).
 */
export function useOpenSession(visible: boolean): number {
  const [session, setSession] = useState(visible ? 1 : 0);
  const [wasVisible, setWasVisible] = useState(visible);
  // state adjusted during render (React's documented pattern for "reset on prop change")
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setSession((s) => s + 1);
  }
  return session;
}

/**
 * The last non-null `value`. Sheets driven by `XModalData | null` keep rendering the last data while they animate out
 * (`visible = modal != null`); key the form by `data.id` so a new opening starts fresh while VM-side updates of the
 * same modal (date/time picked) keep the user's edits.
 */
export function useStickyValue<T>(value: T | null): T | null {
  const [last, setLast] = useState<T | null>(value);
  // state adjusted during render (React's documented pattern for "derive from changed props")
  if (value != null && value !== last) setLast(value);
  return value ?? last;
}

// ---------------------------------------------------------------- navigation

/** Kotlin `onTransactionClick`: every history item (planned ones too) opens `EditTransactionScreen`. */
export function openTransaction(nav: Navigation, transaction: Transaction): void {
  nav.navigateTo(EditTransactionScreen({ initialTransactionId: transaction.id, type: transaction.type }));
}

/** Kotlin account badge tap: the account's transactions. */
export function openAccountTransactions(nav: Navigation, accountId: UUID): void {
  nav.navigateTo(TransactionsScreen({ accountId, categoryId: null }));
}

/** Kotlin category badge tap: the category's transactions. */
export function openCategoryTransactions(nav: Navigation, categoryId: UUID): void {
  nav.navigateTo(TransactionsScreen({ accountId: null, categoryId }));
}
