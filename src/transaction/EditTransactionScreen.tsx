// UI: not ported 1:1 — this screen/component will be designed fresh (see docs/porting/STATUS.md "Fresh UI").
// Only the non-UI helpers of EditTransactionScreen.kt are ported below.
import { TransactionType } from '@ivy/base/model/TransactionType';
import type { TextFieldValue } from '@ivy/compose/textinput';
import type { Category } from '@ivy/data/model/Category';
import { isBlank } from '@ivy/kotlin/Kotlin';

// UI: EditTransactionScreen — fresh design later
// (Kotlin: `viewModel = screenScopedViewModel<EditTransactionViewModel>()`, `uiState = viewModel.uiState()`,
//  `LaunchedEffect(Unit) { viewModel.start(screen) }`, every UI callback sends an `EditTransactionViewEvent`;
//  `onSave` hides the keyboard first.)

// UI: UI — fresh design later

// NOTE(port): the three helpers below are `private` in Kotlin; they are exported so the fresh UI can reuse the
// same focus rules (after the amount: category -> title; after the category: title -> amount; title IME "next":
// amount modal if the amount is 0, otherwise `onSave(true)`).
export function shouldFocusCategory(category: Category | null): boolean {
  return category == null;
}

export function shouldFocusTitle(titleTextFieldValue: TextFieldValue, type: TransactionType): boolean {
  return isBlank(titleTextFieldValue.text) && type !== TransactionType.TRANSFER;
}

export function shouldFocusAmount(amount: number): boolean {
  return amount === 0.0;
}

// testDateTime (preview-only) omitted
// @Preview Preview omitted
// EditTransactionScreenUiTest (screenshot testing, built on the preview) omitted
