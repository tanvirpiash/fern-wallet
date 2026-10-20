/**
 * Area-local helpers for the transactions / planned-payments screens.
 */
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { MoneyKind } from '@ivy/fern/ui';
import type { LocalDateTime } from '@ivy/java/time';
import { UUID } from '@ivy/kotlin/UUID';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { forDisplay } from '@ivy/legacy/IntervalTypeExt';
import { formatDateOnly, formatDateOnlyWithYear } from '@ivy/legacy/utils/DateExt';
// Legacy modal *data* types only (they are the VM's state/event payloads); built here without the legacy UI module.
import type { RecurringRuleModalData } from '@ivy/wallet/ui/theme/modal/RecurringRuleModal';
import type { AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';
import { t } from '@ivy/core/i18n';

// ---------------------------------------------------------------- types

export function typeLabel(type: TransactionType): string {
  switch (type) {
    case TransactionType.INCOME:
      return t('income');
    case TransactionType.EXPENSE:
      return t('expense');
    case TransactionType.TRANSFER:
      return t('transfer');
  }
}

export function moneyKind(type: TransactionType): MoneyKind {
  switch (type) {
    case TransactionType.INCOME:
      return 'income';
    case TransactionType.EXPENSE:
      return 'expense';
    case TransactionType.TRANSFER:
      return 'transfer';
  }
}

// ---------------------------------------------------------------- recurrence text

/** Kotlin `RuleTextRow` (planned payment card): "PLANNED FOR 12 Oct, 2026" / "STARTS Oct. 12 · REPEATS EVERY 1 MONTH". */
export function ruleText(
  oneTime: boolean,
  startDate: LocalDateTime | null,
  intervalN: number | null,
  intervalType: IntervalType | null,
): string {
  if (oneTime) {
    const date = startDate != null ? formatDateOnlyWithYear(startDate.toLocalDate()) : t('null_text');
    return `${t('planned_for_uppercase').trim()} ${date}`;
  }
  const start = startDate != null ? formatDateOnly(startDate.toLocalDate()) : '';
  const interval = intervalType != null ? forDisplay(intervalType, intervalN ?? 0) : '';
  return `${t('starts_date', start).trim()} · ${t('repeats_every', intervalN ?? 0, interval)}`;
}

/** "Repeats every 2 weeks" (lower-case interval, sentence style) for the rule card on Edit Planned. */
export function repeatsText(intervalN: number, intervalType: IntervalType): string {
  return `${t('repeats_every_text')} ${intervalN} ${forDisplay(intervalType, intervalN)}`;
}

// ---------------------------------------------------------------- legacy modal data (VM payloads)

/** Kotlin `RecurringRuleModalData(initialStartDate, initialIntervalN, initialIntervalType, initialOneTime)`. */
export function recurringRuleModalData(
  startDate: LocalDateTime | null,
  intervalN: number | null,
  intervalType: IntervalType | null,
  oneTime: boolean,
): RecurringRuleModalData {
  return {
    initialStartDate: startDate,
    initialIntervalN: intervalN,
    initialIntervalType: intervalType,
    initialOneTime: oneTime,
    id: UUID.randomUUID(),
  };
}

/** Kotlin `AccountModalData(account, baseCurrency, balance)` with its defaults. */
export function accountModalData(account: Account | null, baseCurrency: string, balance: number): AccountModalData {
  return {
    account,
    baseCurrency,
    balance,
    adjustBalanceMode: false,
    forceNonZeroBalance: false,
    autoFocusKeyboard: true,
    id: UUID.randomUUID(),
  };
}

/** Kotlin `CategoryModalData(category)` with its defaults. */
export function categoryModalData(category: Category | null): CategoryModalData {
  return { category, autoFocusKeyboard: true, id: UUID.randomUUID() };
}
