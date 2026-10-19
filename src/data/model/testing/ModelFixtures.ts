import { UUID } from '@ivy/kotlin/UUID';
import { AccountId } from '../Account';
import { CategoryId } from '../Category';
import { TransactionId } from '../Transaction';

export const ModelFixtures = {
  AccountId: AccountId(UUID.randomUUID()),
  CategoryId: CategoryId(UUID.randomUUID()),
  TransactionId: TransactionId(UUID.randomUUID()),
} as const;
