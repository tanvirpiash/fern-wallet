/**
 * Texts of the planned-payment screens: type labels, money tone, the rule's recurrence text.
 */
import { TransactionType } from '@fern/features/transactions/data/transactions';
import type { IntervalType } from '@fern/features/planned/data/plannedPaymentRules';
import type { MoneyKind } from '@fern/fern/ui';
import { intervalForDisplay } from '@fern/core/time/period';
import { formatDateOnly, formatDateOnlyWithYear } from '@fern/core/time/format';
import type { LocalDateTime } from '@js-joda/core';
import { t } from '@fern/core/i18n';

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
  const interval = intervalType != null ? intervalForDisplay(intervalType, intervalN ?? 0) : '';
  return `${t('starts_date', start).trim()} · ${t('repeats_every', intervalN ?? 0, interval)}`;
}

/** "Repeats every 2 weeks" (lower-case interval, sentence style) for the rule card on Edit Planned. */
export function repeatsText(intervalN: number, intervalType: IntervalType): string {
  return `${t('repeats_every_text')} ${intervalN} ${intervalForDisplay(intervalType, intervalN)}`;
}
