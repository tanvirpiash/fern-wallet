/**
 * What the CSV importer reads and writes. Accounts, categories and transactions are saved through the legacy
 * repositories (`runLegacy`): their domain validation (trimmed non-blank names, currency codes, icons, positive
 * amounts, transfer accounts) decides what gets stored, exactly like the Kotlin importers. Plain table reads use the
 * data modules.
 */
import * as Effect from 'effect/Effect';
import * as Result from 'effect/Result';
import * as Crypto from 'expo-crypto';
import { Transaction as LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { runLegacy } from '@ivy/core/legacy';
import { Category as DomainCategory, CategoryId } from '@ivy/data/model/Category';
import { ColorInt } from '@ivy/data/model/primitive/ColorInt';
import { IconAsset } from '@ivy/data/model/primitive/IconAsset';
import { NotBlankTrimmedString } from '@ivy/data/model/primitive/NotBlankTrimmedString';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { TransactionMapper } from '@ivy/data/repository/mapper/TransactionMapper';
import { findAll as findAllAccounts, findMaxOrderNum } from '@ivy/features/accounts/data/accounts';
import { findFirst as findSettings } from '@ivy/features/settings/data/settings';
import { toBigDecimal } from '@ivy/java/math';
import { Account as LegacyAccount, toDomainAccount } from '@ivy/legacy/datamodel/Account';
import { toEntity } from '@ivy/legacy/datamodel/TransactionExt';
import { nextOrderNum } from '@ivy/wallet/domain/pure/util/IvyDomainUtils';
import type { ImportedTransaction } from './csvImporter';

/** An account or category as the importer matches it (by name, ignoring case). */
export interface NamedItem {
  readonly id: string;
  readonly name: string;
}

/** The accounts (not deleted), by order number. */
export async function loadAccounts(): Promise<NamedItem[]> {
  return (await findAllAccounts()).map((it) => ({ id: it.id, name: it.name }));
}

/** The valid categories (`CategoryRepository.findAll`), by order number. */
export async function loadCategories(): Promise<NamedItem[]> {
  const categories = await runLegacy(CategoryRepository.Tag.use((it) => it.findAll()));
  return categories.map((it) => ({ id: it.id.value, name: it.name.value }));
}

export async function loadBaseCurrency(): Promise<string> {
  return (await findSettings()).currency;
}

export interface NewAccount {
  readonly name: string;
  readonly currency: string;
  readonly color: number;
  readonly icon: string | null;
  /** null = after the last account */
  readonly orderNum: number | null;
}

/** Saves a new account; resolves its id, or null when it isn't a valid account (e.g. a bad currency code). */
export async function createAccount(data: NewAccount): Promise<string | null> {
  const orderNum = data.orderNum ?? nextOrderNum(await findMaxOrderNum());
  return runLegacy(
    Effect.gen(function* () {
      const currencyRepository = yield* CurrencyRepository.Tag;
      const accountRepository = yield* AccountRepository.Tag;
      const account = LegacyAccount({
        name: data.name,
        currency: data.currency,
        color: data.color,
        icon: data.icon,
        orderNum,
      });
      const domainAccount = Result.getOrNull(yield* toDomainAccount(account, currencyRepository));
      if (domainAccount == null) return null;
      yield* accountRepository.save(domainAccount);
      return account.id;
    }),
  );
}

export interface NewCategory {
  readonly name: string;
  readonly color: number;
  readonly icon: string | null;
  /** null = after the last category */
  readonly orderNum: number | null;
}

/** Saves a new category; resolves it (trimmed name), or null when the name is blank. */
export async function createCategory(data: NewCategory): Promise<NamedItem | null> {
  return runLegacy(
    Effect.gen(function* () {
      const categoryRepository = yield* CategoryRepository.Tag;
      const name = Result.getOrNull(NotBlankTrimmedString.from(data.name));
      if (name == null) return null;
      const category = DomainCategory({
        id: CategoryId(Crypto.randomUUID()),
        name,
        color: ColorInt(data.color),
        icon: data.icon != null ? Result.getOrNull(IconAsset.from(data.icon)) : null,
        orderNum: data.orderNum ?? nextOrderNum(yield* categoryRepository.findMaxOrderNum()),
      });
      yield* categoryRepository.save(category);
      return { id: category.id.value, name: category.name.value };
    }),
  );
}

/**
 * Saves an imported transaction like the Kotlin importers (legacy transaction → entity → domain → repository):
 * one the domain rejects (e.g. a transfer to the same account) is skipped silently.
 */
export async function saveTransaction(transaction: ImportedTransaction): Promise<void> {
  await runLegacy(
    Effect.gen(function* () {
      const transactionMapper = yield* TransactionMapper.Tag;
      const transactionRepository = yield* TransactionRepository.Tag;
      const legacy = LegacyTransaction({
        id: transaction.id,
        type: transaction.type,
        amount: toBigDecimal(transaction.amount),
        accountId: transaction.accountId,
        toAccountId: transaction.toAccountId,
        toAmount: toBigDecimal(transaction.toAmount),
        dateTime: transaction.dateTime,
        dueDate: transaction.dueDate,
        categoryId: transaction.categoryId,
        title: transaction.title,
        description: transaction.description,
      });
      const domain = Result.getOrNull(yield* transactionMapper.toDomain(toEntity(legacy)));
      if (domain != null) yield* transactionRepository.save(domain);
    }),
  );
}
