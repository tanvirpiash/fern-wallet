/**
 * Transitional (domain pass D2a): conversions between the table models (`src/features/<f>/data`, THE model layer)
 * and the old domain models (`src/data/model`) / legacy `Transaction` that the not-yet-ported legacy Acts and Logic
 * still take and return. Used by the repository adapters in this folder and by new code at its `runLegacy` calls.
 * Goes away with the last legacy caller (D2b / D3).
 *
 * The `toDomain*` functions take rows that already passed the domain rules (`toValidAccount`, `toValidCategory`,
 * `toValidTag`, `toRepositoryForm`), so they can't fail; the `fromDomain*` ones are the old mappers' `toEntity`.
 */
import { LegacyTag } from '@ivy/base/legacy/LegacyTag';
import { LegacyTransaction } from '@ivy/base/legacy/Transaction';
import { TransactionType } from '@ivy/base/model/TransactionType';
import { accountRow, validAccountsById, type ValidAccount } from '@ivy/features/accounts/logic/accounts';
import type { Category } from '@ivy/features/categories/data/categories';
import { categoryRow } from '@ivy/features/categories/logic/categories';
import type { Tag } from '@ivy/features/tags/data/tags';
import type { Transaction } from '@ivy/features/transactions/data/transactions';
import { toBigDecimal } from '@ivy/java/math';
import { persistentListOf, type ImmutableList } from '@ivy/kotlin/collections';
import { Account as DomainAccount, AccountId } from '../model/Account';
import { Category as DomainCategory, CategoryId } from '../model/Category';
import { AssetCode } from '../model/primitive/AssetCode';
import { ColorInt } from '../model/primitive/ColorInt';
import { IconAsset } from '../model/primitive/IconAsset';
import { NotBlankTrimmedString } from '../model/primitive/NotBlankTrimmedString';
import { PositiveDouble } from '../model/primitive/PositiveDouble';
import { Tag as DomainTag, TagId } from '../model/Tag';
import {
  Expense,
  getFromAccount,
  getToAccount,
  Income,
  TransactionId,
  TransactionMetadata,
  Transfer,
  type Transaction as DomainTransaction,
} from '../model/Transaction';
import { PositiveValue } from '../model/Value';

const icon = (name: string | null): IconAsset | null => (name != null ? IconAsset.unsafe(name) : null);

// ---------------------------------------------------------------- accounts

export function toDomainAccount(account: ValidAccount): DomainAccount {
  return DomainAccount({
    id: AccountId(account.id),
    name: NotBlankTrimmedString.unsafe(account.name),
    asset: AssetCode.unsafe(account.currency),
    color: ColorInt(account.color),
    icon: icon(account.icon),
    includeInBalance: account.includeInBalance,
    orderNum: account.orderNum,
  });
}

/** Kotlin `AccountMapper.toEntity` */
export function fromDomainAccount(account: DomainAccount): ValidAccount {
  return {
    ...accountRow({
      name: account.name.value,
      currency: account.asset.code,
      color: account.color.value,
      icon: account.icon?.id ?? null,
      orderNum: account.orderNum,
      includeInBalance: account.includeInBalance,
      isSynced: true,
      isDeleted: false,
      id: account.id.value,
    }),
    currency: account.asset.code,
  };
}

// ---------------------------------------------------------------- categories

export function toDomainCategory(category: Category): DomainCategory {
  return DomainCategory({
    id: CategoryId(category.id),
    name: NotBlankTrimmedString.unsafe(category.name),
    color: ColorInt(category.color),
    icon: icon(category.icon),
    orderNum: category.orderNum,
  });
}

/** Kotlin `CategoryMapper.toEntity` */
export function fromDomainCategory(category: DomainCategory): Category {
  return categoryRow({
    name: category.name.value,
    color: category.color.value,
    icon: category.icon?.id ?? null,
    orderNum: category.orderNum,
    isSynced: true,
    isDeleted: false,
    id: category.id.value,
  });
}

// ---------------------------------------------------------------- tags

export function toDomainTag(tag: Tag): DomainTag {
  return DomainTag({
    id: TagId(tag.id),
    name: NotBlankTrimmedString.unsafe(tag.name),
    description: tag.description,
    color: ColorInt(tag.color),
    icon: icon(tag.icon),
    orderNum: tag.orderNum,
    creationTimestamp: tag.dateTime,
  });
}

// ---------------------------------------------------------------- transactions

/**
 * The domain transaction of a row in repository form (`toRepositoryForm`); `currencyOf` gives the account's asset
 * code (`AccountRepository.findById(id).asset`).
 */
export function toDomainTransaction(
  t: Transaction,
  currencyOf: (accountId: string) => string,
  tags: readonly string[] = [],
): DomainTransaction {
  const base = {
    id: TransactionId(t.id),
    title: t.title != null ? NotBlankTrimmedString.unsafe(t.title) : null,
    description: t.description != null ? NotBlankTrimmedString.unsafe(t.description) : null,
    category: t.categoryId != null ? CategoryId(t.categoryId) : null,
    time: (t.dateTime ?? t.dueDate)!,
    settled: t.dateTime != null,
    metadata: TransactionMetadata({
      recurringRuleId: t.recurringRuleId,
      paidForDateTime: t.paidForDateTime,
      loanId: t.loanId,
      loanRecordId: t.loanRecordId,
    }),
    tags: tags.map(TagId),
  };
  const fromValue = PositiveValue({
    amount: PositiveDouble.unsafe(t.amount),
    asset: AssetCode.unsafe(currencyOf(t.accountId)),
  });
  switch (t.type) {
    case TransactionType.INCOME:
      return Income({ ...base, value: fromValue, account: AccountId(t.accountId) });
    case TransactionType.EXPENSE:
      return Expense({ ...base, value: fromValue, account: AccountId(t.accountId) });
    case TransactionType.TRANSFER: {
      const toAccountId = t.toAccountId!;
      return Transfer({
        ...base,
        fromAccount: AccountId(t.accountId),
        fromValue,
        toAccount: AccountId(toAccountId),
        toValue: PositiveValue({
          amount: PositiveDouble.unsafe(t.toAmount ?? t.amount),
          asset: AssetCode.unsafe(currencyOf(toAccountId)),
        }),
      });
    }
  }
}

/**
 * The domain transactions of rows in repository form (the repository's `toDomain`), with the tag ids of
 * `tagIds` (empty when not given).
 */
export async function toDomainTransactions(
  rows: readonly Transaction[],
  tagIds?: ReadonlyMap<string, readonly string[]>,
): Promise<DomainTransaction[]> {
  if (rows.length === 0) return [];
  const accounts = await validAccountsById();
  const currencyOf = (id: string) => accounts.get(id)!.currency;
  return rows.map((it) => toDomainTransaction(it, currencyOf, tagIds?.get(it.id) ?? []));
}

/** Kotlin `TransactionMapper.toEntity` */
export function fromDomainTransaction(t: DomainTransaction): Transaction {
  const type =
    t._tag === 'Expense'
      ? TransactionType.EXPENSE
      : t._tag === 'Income'
        ? TransactionType.INCOME
        : TransactionType.TRANSFER;
  return {
    accountId: getFromAccount(t).value,
    type,
    amount: t._tag === 'Transfer' ? t.fromValue.amount.value : t.value.amount.value,
    toAccountId: getToAccount(t)?.value ?? null,
    toAmount: t._tag === 'Transfer' ? t.toValue.amount.value : null,
    title: t.title?.value ?? null,
    description: t.description?.value ?? null,
    dateTime: t.settled ? t.time : null,
    categoryId: t.category?.value ?? null,
    dueDate: !t.settled ? t.time : null,
    paidForDateTime: t.metadata.paidForDateTime,
    recurringRuleId: t.metadata.recurringRuleId,
    attachmentUrl: null,
    loanId: t.metadata.loanId,
    loanRecordId: t.metadata.loanRecordId,
    isSynced: true,
    isDeleted: false,
    id: t.id.value,
  };
}

/** Kotlin `TransactionEntity.toLegacyDomain(tags)`: the legacy model (`toAmount` defaults to the amount). */
export function toLegacyTransaction(
  t: Transaction,
  tags: ImmutableList<LegacyTag> = persistentListOf(),
): LegacyTransaction {
  return LegacyTransaction({
    accountId: t.accountId,
    type: t.type,
    amount: toBigDecimal(t.amount),
    toAccountId: t.toAccountId,
    toAmount: t.toAmount != null ? toBigDecimal(t.toAmount) : toBigDecimal(t.amount),
    title: t.title,
    description: t.description,
    dateTime: t.dateTime,
    categoryId: t.categoryId,
    dueDate: t.dueDate,
    recurringRuleId: t.recurringRuleId,
    paidFor: t.paidForDateTime,
    attachmentUrl: t.attachmentUrl,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    id: t.id,
    tags,
  });
}

/** The table model of a legacy `Transaction` (Kotlin `Transaction.toEntity()`; the tags are left out). */
export function fromLegacyTransaction(t: LegacyTransaction): Transaction {
  return {
    accountId: t.accountId,
    type: t.type,
    amount: t.amount.toDouble(),
    toAccountId: t.toAccountId,
    toAmount: t.toAmount.toDouble(),
    title: t.title,
    description: t.description,
    dateTime: t.dateTime,
    categoryId: t.categoryId,
    dueDate: t.dueDate,
    recurringRuleId: t.recurringRuleId,
    paidForDateTime: t.paidFor,
    attachmentUrl: t.attachmentUrl,
    loanId: t.loanId,
    loanRecordId: t.loanRecordId,
    isSynced: t.isSynced,
    isDeleted: t.isDeleted,
    id: t.id,
  };
}

/** Kotlin `toLegacy(domain, mapper)`: a domain transaction (as returned by a legacy Act) as the legacy model. */
export function domainToLegacyTransaction(t: DomainTransaction): LegacyTransaction {
  return toLegacyTransaction(fromDomainTransaction(t));
}

/** Kotlin `Tag.toLegacyTag()` */
export function toLegacyTag(tag: Tag): LegacyTag {
  return LegacyTag({ id: tag.id, name: tag.name });
}
