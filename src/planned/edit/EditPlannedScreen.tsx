// UI: not ported 1:1 — this screen/component will be designed fresh (see docs/porting/STATUS.md "Fresh UI").
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { TextFieldValue } from '@ivy/compose/textinput';
import type { LocalDateTime } from '@ivy/java/time';
import { isBlank } from '@ivy/kotlin/Kotlin';
import { hasRecurringRule } from './RecurringRule';

// UI: EditPlannedScreen — fresh design later
//   (wiring: `const viewModel = screenScopedViewModel(EditPlannedViewModel)`, `viewModel.uiState()`,
//   `LaunchedEffect([], () => Effect.sync(() => viewModel.start(screen)))`, events via `viewModel.onEvent`)

/**
 * Flow Empty: Type -> Amount -> Category -> Recurring Rule -> Title
 * Flow Amount + Category: Recurring Rule -> Title
 */
// UI: UI — fresh design later

// NOTE(port): the helpers below are `private` in Kotlin; exported so the fresh UI can reuse the same flow logic.
export function shouldFocusCategory(category: Category | null, type: TransactionType): boolean {
  return category == null && type !== TransactionType.TRANSFER;
}

export function shouldFocusTitle(titleTextFieldValue: TextFieldValue, type: TransactionType): boolean {
  return isBlank(titleTextFieldValue.text) && type !== TransactionType.TRANSFER;
}

export function shouldFocusRecurring(
  startDate: LocalDateTime | null,
  intervalN: number | null,
  intervalType: IntervalType | null,
  oneTime: boolean,
): boolean {
  return !hasRecurringRule(
    /* startDate = */ startDate,
    /* intervalN = */ intervalN,
    /* intervalType = */ intervalType,
    /* oneTime = */ oneTime,
  );
}

export function shouldFocusAmount(amount: number): boolean {
  return amount === 0.0;
}

// @Preview Preview omitted
