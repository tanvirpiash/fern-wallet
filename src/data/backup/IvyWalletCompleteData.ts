import { Field, serializable } from '@ivy/kotlinx/serialization';
import { AccountEntity } from '../db/entity/AccountEntity';
import { BudgetEntity } from '../db/entity/BudgetEntity';
import { CategoryEntity } from '../db/entity/CategoryEntity';
import { LoanEntity } from '../db/entity/LoanEntity';
import { LoanRecordEntity } from '../db/entity/LoanRecordEntity';
import { PlannedPaymentRuleEntity } from '../db/entity/PlannedPaymentRuleEntity';
import { SettingsEntity } from '../db/entity/SettingsEntity';
import { TagAssociationEntity } from '../db/entity/TagAssociationEntity';
import { TagEntity } from '../db/entity/TagEntity';
import { TransactionEntity } from '../db/entity/TransactionEntity';

/** @Keep @Serializable */
export interface IvyWalletCompleteData {
  readonly accounts: readonly AccountEntity[];
  readonly budgets: readonly BudgetEntity[];
  readonly categories: readonly CategoryEntity[];
  readonly loanRecords: readonly LoanRecordEntity[];
  readonly loans: readonly LoanEntity[];
  readonly plannedPaymentRules: readonly PlannedPaymentRuleEntity[];
  readonly settings: readonly SettingsEntity[];
  readonly transactions: readonly TransactionEntity[];
  /** `HashMap<String, String>` */
  readonly sharedPrefs: Readonly<Record<string, string>>;
  readonly tags: readonly TagEntity[];
  readonly tagAssociations: readonly TagAssociationEntity[];
}

export const IvyWalletCompleteData = serializable<IvyWalletCompleteData>({
  accounts: Field.list(AccountEntity).default(() => []),
  budgets: Field.list(BudgetEntity).default(() => []),
  categories: Field.list(CategoryEntity).default(() => []),
  loanRecords: Field.list(LoanRecordEntity).default(() => []),
  loans: Field.list(LoanEntity).default(() => []),
  plannedPaymentRules: Field.list(PlannedPaymentRuleEntity).default(() => []),
  settings: Field.list(SettingsEntity).default(() => []),
  transactions: Field.list(TransactionEntity).default(() => []),
  sharedPrefs: Field.stringMap().default(() => ({})),
  tags: Field.list(TagEntity).default(() => []),
  tagAssociations: Field.list(TagAssociationEntity).default(() => []),
});
