/**
 * Helpers shared by the Report and Pie chart screens (area-local, not part of `@ivy/fern/*`).
 */
import * as Effect from 'effect/Effect';
import { useEffect, useState } from 'react';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { appRuntime, reportExit } from '@ivy/di/AppRuntime';
import type { MoneyKind } from '@ivy/fern/ui';
import { Unit } from '@ivy/kotlin/Kotlin';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { format } from '@ivy/legacy/utils/AmountFormatting';
import { AccountsAct } from '@ivy/wallet/domain/action/account/AccountsAct';

/** `#RRGGBB` → signed ARGB int (what `ItemIcon` / `ColorDot` take for user colors). */
export function hexToArgb(hex: string): number {
  return parseInt(`FF${hex.replace('#', '').slice(0, 6)}`, 16) | 0;
}

/** Kotlin `PercentText`: `amount / total * 100` with 2 decimals, `0` when the total is 0. */
export function percentOf(amount: number, total: number): string {
  return total !== 0 ? `${format((amount / total) * 100, 2)}%` : '0%';
}

export function moneyKindOf(type: TransactionType): MoneyKind {
  switch (type) {
    case TransactionType.INCOME:
      return 'income';
    case TransactionType.EXPENSE:
      return 'expense';
    case TransactionType.TRANSFER:
      return 'transfer';
  }
}

/**
 * All (legacy) accounts, loaded once through `AccountsAct`. Used where the VM state has no account list (pie chart
 * transactions) or only the filtered one (report filter, see ReportFilterSheet). `null` until loaded.
 */
export function useAllAccounts(): readonly Account[] | null {
  const [accounts, setAccounts] = useState<readonly Account[] | null>(null);
  useEffect(() => {
    let alive = true;
    const fiber = appRuntime().runFork(
      Effect.gen(function* () {
        const act = yield* AccountsAct.Tag;
        const all = yield* act.invoke(Unit);
        if (alive) setAccounts(all);
      }),
    );
    fiber.addObserver((exit) => reportExit('useAllAccounts', exit));
    return () => {
      alive = false;
    };
  }, []);
  return accounts;
}
