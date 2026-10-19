import type { TransactionType } from '@ivy/base/model/TransactionType';
import type { Category } from '@ivy/data/model/Category';
import type { IntervalType } from '@ivy/data/model/IntervalType';
import type { LocalDateTime } from '@ivy/java/time';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { Account } from '@ivy/legacy/datamodel/Account';
import type { RecurringRuleModalData } from '@ivy/wallet/ui/theme/modal/RecurringRuleModal';
import type { AccountModalData } from '@ivy/wallet/ui/theme/modal/edit/AccountModal';
import type { CategoryModalData } from '@ivy/wallet/ui/theme/modal/edit/CategoryModal';

/** @Immutable */
export interface EditPlannedScreenState {
  readonly currency: string;
  readonly transactionType: TransactionType;
  readonly startDate: LocalDateTime | null;
  readonly intervalN: number | null;
  readonly intervalType: IntervalType | null;
  readonly oneTime: boolean;
  readonly initialTitle: string | null;
  readonly description: string | null;
  readonly categories: ImmutableList<Category>;
  readonly accounts: ImmutableList<Account>;
  readonly account: Account | null;
  readonly category: Category | null;
  readonly amount: number;
  readonly categoryModalVisible: boolean;
  readonly descriptionModalVisible: boolean;
  readonly deleteTransactionModalVisible: boolean;
  readonly categoryModalData: CategoryModalData | null;
  readonly accountModalData: AccountModalData | null;
  readonly recurringRuleModalData: RecurringRuleModalData | null;
  readonly transactionTypeModalVisible: boolean;
  readonly amountModalVisible: boolean;
}

export function EditPlannedScreenState(p: EditPlannedScreenState): EditPlannedScreenState {
  return p;
}
