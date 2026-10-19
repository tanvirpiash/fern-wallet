import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import * as Fiber from 'effect/Fiber';
import type * as Layer from 'effect/Layer';
import * as Result from 'effect/Result';
import { Directory, File } from 'expo-file-system';
import { injectable } from '@ivy/di/Hilt';
import { Context } from '@ivy/android/content/Context';
import { Timber } from '@ivy/android/util/Log';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { unzip, zip } from '@ivy/base/legacy/ZipUtils';
import { DispatchersProvider } from '@ivy/base/threading/DispatchersProvider';
import { groupBy, persistentListOf } from '@ivy/kotlin/collections';
import { tryCatch, tryFinally } from '@ivy/kotlin/coroutines';
import { kContains } from '@ivy/kotlin/equals';
import { doubleToString, error, nn, type Pair } from '@ivy/kotlin/Kotlin';
import type { UUID } from '@ivy/kotlin/UUID';
import { FieldSpec, KSerializerImpl, type KSerializer } from '@ivy/kotlinx/serialization';
import { DataObserver, DataWriteEvent } from '../DataObserver';
import { AccountDao } from '../db/dao/read/AccountDao';
import { BudgetDao } from '../db/dao/read/BudgetDao';
import { CategoryDao } from '../db/dao/read/CategoryDao';
import { LoanDao } from '../db/dao/read/LoanDao';
import { LoanRecordDao } from '../db/dao/read/LoanRecordDao';
import { PlannedPaymentRuleDao } from '../db/dao/read/PlannedPaymentRuleDao';
import { SettingsDao } from '../db/dao/read/SettingsDao';
import { TagAssociationDao } from '../db/dao/read/TagAssociationDao';
import { TagDao } from '../db/dao/read/TagDao';
import { TransactionDao } from '../db/dao/read/TransactionDao';
import { WriteBudgetDao } from '../db/dao/write/WriteBudgetDao';
import { WriteCategoryDao } from '../db/dao/write/WriteCategoryDao';
import { WriteLoanDao } from '../db/dao/write/WriteLoanDao';
import { WriteLoanRecordDao } from '../db/dao/write/WriteLoanRecordDao';
import { WritePlannedPaymentRuleDao } from '../db/dao/write/WritePlannedPaymentRuleDao';
import { WriteSettingsDao } from '../db/dao/write/WriteSettingsDao';
import { WriteTagAssociationDao } from '../db/dao/write/WriteTagAssociationDao';
import { WriteTagDao } from '../db/dao/write/WriteTagDao';
import { WriteTransactionDao } from '../db/dao/write/WriteTransactionDao';
import { Charsets, FileSystem, toByteArray } from '../file/FileSystem';
import type { Account } from '../model/Account';
import { AccountRepository } from '../repository/AccountRepository';
import { AccountMapper } from '../repository/mapper/AccountMapper';
import { ImportResult } from './ImportResult';
import { IvyWalletCompleteData } from './IvyWalletCompleteData';

// TODO: Legacy code, needs improvements
export class BackupDataUseCase {
  static readonly Tag = EffectContext.Service<BackupDataUseCase>('com.ivy.data.backup.BackupDataUseCase');
  static readonly layer: Layer.Layer<BackupDataUseCase> = injectable(
    BackupDataUseCase.Tag,
    () =>
      [
        AccountDao,
        BudgetDao,
        CategoryDao,
        LoanRecordDao,
        LoanDao,
        PlannedPaymentRuleDao,
        SettingsDao,
        TransactionDao,
        WriteTransactionDao,
        SharedPrefs,
        AccountRepository,
        AccountMapper,
        WriteCategoryDao,
        WriteSettingsDao,
        WriteBudgetDao,
        WriteLoanDao,
        WriteLoanRecordDao,
        WritePlannedPaymentRuleDao,
        Context,
        Json,
        DispatchersProvider,
        FileSystem,
        DataObserver,
        TagDao,
        TagAssociationDao,
        WriteTagDao,
        WriteTagAssociationDao,
      ] as const,
    (...deps) => new BackupDataUseCase(...deps),
  );

  constructor(
    private readonly accountDao: AccountDao,
    private readonly budgetDao: BudgetDao,
    private readonly categoryDao: CategoryDao,
    private readonly loanRecordDao: LoanRecordDao,
    private readonly loanDao: LoanDao,
    private readonly plannedPaymentRuleDao: PlannedPaymentRuleDao,
    private readonly settingsDao: SettingsDao,
    private readonly transactionDao: TransactionDao,
    private readonly transactionWriter: WriteTransactionDao,
    private readonly sharedPrefs: SharedPrefs,
    private readonly accountRepository: AccountRepository,
    private readonly accountMapper: AccountMapper,
    private readonly categoryWriter: WriteCategoryDao,
    private readonly settingsWriter: WriteSettingsDao,
    private readonly budgetWriter: WriteBudgetDao,
    private readonly loanWriter: WriteLoanDao,
    private readonly loanRecordWriter: WriteLoanRecordDao,
    private readonly plannedPaymentRuleWriter: WritePlannedPaymentRuleDao,
    /** @ApplicationContext */
    private readonly context: Context,
    private readonly json: Json,
    private readonly dispatchersProvider: DispatchersProvider,
    private readonly fileSystem: FileSystem,
    private readonly dataObserver: DataObserver,
    private readonly tagsReader: TagDao,
    private readonly tagAssociationReader: TagAssociationDao,
    private readonly tagsWriter: WriteTagDao,
    private readonly tagAssociationWriter: WriteTagAssociationDao,
  ) {}

  /** `zipFileUri: Uri` — NOTE(port): a URI string (`file://…` / `content://…`). */
  exportToFile(zipFileUri: string): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      const jsonString = yield* this.generateJsonBackup();
      const file = this.createJsonDataFile(jsonString);
      zip(/* context = */ this.context, zipFileUri, [file]);
      this.clearCacheDir();
    });
  }

  private createJsonDataFile(jsonString: string): File {
    const fileNamePrefix = 'data';
    const fileNameSuffix = '.json';
    const outputDir = this.context.cacheDir;

    // `File.createTempFile(prefix, suffix, dir)`
    const file = new File(outputDir, `${fileNamePrefix}${randomTempFileNumber()}${fileNameSuffix}`);
    file.create({ intermediates: true, overwrite: true });
    file.writeSync(toByteArray(jsonString, Charsets.UTF_16));

    return file;
  }

  generateJsonBackup(): Effect.Effect<string> {
    return Effect.gen({ self: this }, function* () {
      const [
        accounts,
        budgets,
        categories,
        loanRecords,
        loans,
        plannedPaymentRules,
        settings,
        transactions,
        sharedPrefs,
        tags,
        tagAssociations,
      ] = yield* Effect.all(
        [
          this.accountDao.findAll(),
          this.budgetDao.findAll(),
          this.categoryDao.findAll(),
          this.loanRecordDao.findAll(),
          this.loanDao.findAll(),
          this.plannedPaymentRuleDao.findAll(),
          this.settingsDao.findAll(),
          this.transactionDao.findAll(),
          Effect.sync(() => this.getSharedPrefsData()),
          this.tagsReader.findAll(),
          this.tagAssociationReader.findAll(),
        ] as const,
        { concurrency: 'unbounded' },
      );

      const completeData = IvyWalletCompleteData.create({
        accounts: accounts,
        budgets: budgets,
        categories: categories,
        loanRecords: loanRecords,
        loans: loans,
        plannedPaymentRules: plannedPaymentRules,
        settings: settings,
        transactions: transactions,
        sharedPrefs: sharedPrefs,
        tags: tags,
        tagAssociations: tagAssociations,
      });

      // NOTE(port): `json.encodeToString(completeData)`. The runtime's `encodeToString` prints Doubles the JS way
      // (`0`, `1e21`); kotlinx prints Kotlin's `Double.toString()` (`0.0`, `1.0E21`). To keep the backup
      // byte-compatible with the Kotlin app this walks the same KSerializer (encodeDefaults = false) and
      // formats Doubles like Kotlin.
      return kotlinxEncodeToString(IvyWalletCompleteData, completeData);
    });
  }

  /** `HashMap<String, String>` — NOTE(port): keys are inserted in java.util.HashMap iteration order. */
  private getSharedPrefsData(): Record<string, string> {
    const hashmap = new Map<string, string>();
    hashmap.set(
      SharedPrefs.SHOW_NOTIFICATIONS,
      String(this.sharedPrefs.getBoolean(SharedPrefs.SHOW_NOTIFICATIONS, true)),
    );

    hashmap.set(SharedPrefs.APP_LOCK_ENABLED, String(this.sharedPrefs.getBoolean(SharedPrefs.APP_LOCK_ENABLED, false)));

    hashmap.set(
      SharedPrefs.HIDE_CURRENT_BALANCE,
      String(this.sharedPrefs.getBoolean(SharedPrefs.HIDE_CURRENT_BALANCE, false)),
    );

    hashmap.set(
      SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE,
      String(this.sharedPrefs.getBoolean(SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE, false)),
    );

    return javaHashMapToRecord(hashmap);
  }

  importBackupFile(
    backupFileUri: string,
    onProgress: (progressPercent: number) => Effect.Effect<void>,
  ): Effect.Effect<ImportResult> {
    return tryFinally(
      tryCatch(
        Effect.gen({ self: this }, function* () {
          const jsonString =
            (yield* tryCatch(this.extractAndReadBackupZip(backupFileUri, onProgress), (_e) =>
              Result.getOrNull(this.fileSystem.read(backupFileUri, Charsets.UTF_16)),
            )) ?? '';

          return yield* this.importJson(jsonString, onProgress, /* clearCacheDir = */ true);
        }),
        (e) => {
          Timber.e(`Import error: ${String(e)}`);
          return ImportResult({
            rowsFound: 0,
            transactionsImported: 0,
            accountsImported: 0,
            categoriesImported: 0,
            failedRows: persistentListOf(),
          });
        },
      ),
      () => this.dataObserver.post(DataWriteEvent.AllDataChange),
    );
  }

  private extractAndReadBackupZip(
    backupFileUri: string,
    onProgress: (progressPercent: number) => Effect.Effect<void>,
  ): Effect.Effect<string | null> {
    return Effect.gen({ self: this }, function* () {
      const folderName = 'backup' + Date.now();
      const cacheFolderPath = new Directory(this.context.cacheDir, folderName);

      unzip(this.context, backupFileUri, cacheFolderPath);

      const filesArray = cacheFolderPath.exists ? cacheFolderPath.list() : null;

      yield* onProgress(0.05);

      if (filesArray == null || filesArray.length === 0) {
        error("Couldn't unzip");
      }

      const filesList = filesArray.filter((it) => this.hasJsonExtension(it));

      yield* onProgress(0.1);

      if (filesList.length !== 1) {
        error("Didn't unzip exactly one file.");
      }

      return Result.getOrNull(this.fileSystem.read(filesList[0].uri, Charsets.UTF_16));
    });
  }

  importJson(
    jsonString: string,
    onProgress: (progressPercent: number) => Effect.Effect<void> = () => Effect.void,
    clearCacheDir = false,
  ): Effect.Effect<ImportResult> {
    return Effect.gen({ self: this }, function* () {
      const modifiedJsonString = yield* this.accommodateExistingAccountsAndCategories(jsonString);
      const ivyWalletCompleteData =
        (modifiedJsonString != null ? this.json.decodeFromString(IvyWalletCompleteData, modifiedJsonString) : null) ??
        error('Failed to parse backup JSON.');

      yield* onProgress(0.4);
      yield* this.insertDataToDb(/* completeData = */ ivyWalletCompleteData, /* onProgress = */ onProgress);
      yield* onProgress(1.0);

      if (clearCacheDir) {
        this.clearCacheDir();
      }

      return ImportResult({
        rowsFound: ivyWalletCompleteData.transactions.length,
        transactionsImported: ivyWalletCompleteData.transactions.length,
        accountsImported: ivyWalletCompleteData.accounts.length,
        categoriesImported: ivyWalletCompleteData.categories.length,
        failedRows: persistentListOf(),
      });
    });
  }

  private accommodateExistingAccountsAndCategories(jsonString: string | null): Effect.Effect<string | null> {
    return Effect.gen({ self: this }, function* () {
      if (jsonString == null) return null;

      const ivyWalletCompleteData = this.json.decodeFromString(IvyWalletCompleteData, jsonString);
      const replacementPairs = yield* this.getReplacementPairs(ivyWalletCompleteData);

      let modifiedString: string | null = jsonString;
      replacementPairs.forEach((it) => {
        // Kotlin `String.replace(old, new)` replaces every occurrence
        modifiedString = nn(modifiedString).split(it[0].toString()).join(it[1].toString());
      });

      return modifiedString;
    });
  }

  private insertDataToDb(
    completeData: IvyWalletCompleteData,
    onProgress: (progressPercent: number) => Effect.Effect<void> = () => Effect.void,
  ): Effect.Effect<void> {
    return Effect.gen({ self: this }, function* () {
      yield* this.transactionWriter.saveMany(completeData.transactions);
      yield* onProgress(0.6);

      const accounts = Effect.gen({ self: this }, function* () {
        const domainAccounts: Account[] = [];
        for (const entity of completeData.accounts) {
          const account = Result.getOrNull(yield* this.accountMapper.toDomain(entity));
          if (account != null) domainAccounts.push(account);
        }
        yield* this.accountRepository.saveMany(domainAccounts);
      });
      const budgets = this.budgetWriter.saveMany(completeData.budgets);
      const categories = this.categoryWriter.saveMany(completeData.categories);
      yield* Effect.all([accounts, budgets, categories], { concurrency: 'unbounded', discard: true });

      yield* onProgress(0.7);

      const loans = this.loanWriter.saveMany(completeData.loans);
      const loanRecords = this.loanRecordWriter.saveMany(completeData.loanRecords);

      yield* Effect.all([loans, loanRecords], { concurrency: 'unbounded', discard: true });

      yield* onProgress(0.8);

      const tags = this.tagsWriter.save(completeData.tags);
      const tagAssociations = this.tagAssociationWriter.save(completeData.tagAssociations);

      const plannedPayments = this.plannedPaymentRuleWriter.saveMany(completeData.plannedPaymentRules);
      const settings = Effect.gen({ self: this }, function* () {
        yield* this.settingsWriter.deleteAll();
        yield* this.settingsWriter.saveMany(completeData.settings);
      });
      const pending = yield* Effect.forkChild(
        Effect.all([plannedPayments, settings, tags, tagAssociations], { concurrency: 'unbounded', discard: true }),
      );

      this.sharedPrefs.putBoolean(
        SharedPrefs.SHOW_NOTIFICATIONS,
        toBoolean(completeData.sharedPrefs[SharedPrefs.SHOW_NOTIFICATIONS] ?? 'true'),
      );

      this.sharedPrefs.putBoolean(
        SharedPrefs.APP_LOCK_ENABLED,
        toBoolean(completeData.sharedPrefs[SharedPrefs.APP_LOCK_ENABLED] ?? 'false'),
      );

      this.sharedPrefs.putBoolean(
        SharedPrefs.HIDE_CURRENT_BALANCE,
        toBoolean(completeData.sharedPrefs[SharedPrefs.HIDE_CURRENT_BALANCE] ?? 'false'),
      );

      this.sharedPrefs.putBoolean(
        SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE,
        toBoolean(completeData.sharedPrefs[SharedPrefs.TRANSFERS_AS_INCOME_EXPENSE] ?? 'false'),
      );

      // plannedPayments.await(); settings.await(); tags.await(); tagAssociations.await()
      yield* Fiber.join(pending);

      yield* onProgress(0.9);
    });
  }

  /**
   * This is used to replace account & category Ids in backup data with existing Ids
   * This removes the problem of duplicate Accounts & Categories
   *
   * returns a Pair<A,B> of IDs where A is the UUID that needs to be replaced with B
   */
  private getReplacementPairs(completeData: IvyWalletCompleteData): Effect.Effect<Pair<UUID, UUID>[]> {
    return Effect.gen({ self: this }, function* () {
      const existingAccountsList = yield* this.accountDao.findAll();
      const existingCategoryList = yield* this.categoryDao.findAll();

      const backupAccountsList = completeData.accounts;
      const backupCategoryList = completeData.categories;

      if (existingAccountsList.length === 0 && existingCategoryList.length === 0) {
        return [];
      }

      const sumAccountList = [...existingAccountsList, ...backupAccountsList];
      const sumCategoriesList = [...existingCategoryList, ...backupCategoryList];

      const accountsReplace = [...groupBy(sumAccountList, (it) => it.name).values()]
        .filter((it) => it.length === 2)
        .map((it): Pair<UUID, UUID> => {
          const accountsZero = it[0];
          const accountsFirst = it[1];

          if (kContains(backupAccountsList, accountsZero)) {
            return [accountsZero.id, accountsFirst.id];
          } else {
            return [accountsFirst.id, accountsZero.id];
          }
        });

      const categoriesReplace = [...groupBy(sumCategoriesList, (it) => it.name).values()]
        .filter((it) => it.length === 2)
        .map((it): Pair<UUID, UUID> => {
          const categoryZero = it[0];
          const categoryFirst = it[1];

          if (kContains(completeData.categories, categoryZero)) {
            return [categoryZero.id, categoryFirst.id];
          } else {
            return [categoryFirst.id, categoryZero.id];
          }
        });

      return [...accountsReplace, ...categoriesReplace];
    });
  }

  private hasJsonExtension(file: File | Directory): boolean {
    const name = file.name;
    const lastIndexOf = name.lastIndexOf('.');
    if (lastIndexOf === -1) {
      return false;
    }

    return name.substring(lastIndexOf).toLowerCase() === '.json';
  }

  private clearCacheDir(): void {
    // `context.cacheDir.deleteRecursively()` — NOTE(port): Android recreates the cache dir on the next
    // `getCacheDir()`; Expo doesn't, so only its contents are deleted. Failures are ignored (deleteRecursively
    // returns false instead of throwing).
    try {
      const cacheDir = new Directory(this.context.cacheDir);
      if (!cacheDir.exists) return;
      for (const it of cacheDir.list()) {
        try {
          it.delete();
        } catch {
          // ignored
        }
      }
    } catch {
      // ignored
    }
  }
}

/** Kotlin `String.toBoolean()` */
function toBoolean(self: string): boolean {
  return self.toLowerCase() === 'true';
}

/** `File.createTempFile` random part (a non-negative Long). */
function randomTempFileNumber(): string {
  return String(Math.floor(Math.random() * Number.MAX_SAFE_INTEGER));
}

/** java.lang.String.hashCode() */
function javaStringHashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

/** Entries in `java.util.HashMap` iteration order (default capacity 16, load factor 0.75). */
function javaHashMapToRecord(map: ReadonlyMap<string, string>): Record<string, string> {
  let capacity = 16;
  while (map.size > capacity * 0.75) capacity *= 2;
  const ordered = [...map.entries()]
    .map(([key, value], insertion) => {
      const h = javaStringHashCode(key);
      return { key, value, insertion, bucket: (h ^ (h >>> 16)) & (capacity - 1) };
    })
    .sort((a, b) => a.bucket - b.bucket || a.insertion - b.insertion);
  const out: Record<string, string> = {};
  for (const it of ordered) out[it.key] = it.value;
  return out;
}

/**
 * kotlinx `Json.encodeToString` (encodeDefaults = false) with Kotlin number formatting: walks the KSerializer's
 * field specs over its `encode()` output and prints Double/Float fields with Kotlin's `Double.toString()`.
 */
function kotlinxEncodeToString<T>(serializer: KSerializer<T>, value: T): string {
  return encodeObject(serializer as KSerializer<unknown>, serializer.encode(value));
}

function encodeObject(serializer: KSerializer<unknown>, encoded: Record<string, unknown>): string {
  const specs = new Map<string, FieldSpec<unknown>>();
  for (const [key, f] of Object.entries(serializer.fields as Record<string, FieldSpec<unknown>>)) {
    specs.set(f.serialName ?? key, f);
  }
  const parts: string[] = [];
  for (const [name, v] of Object.entries(encoded)) {
    const spec = specs.get(name);
    parts.push(`${JSON.stringify(name)}:${spec != null ? encodeJsonValue(spec, v) : JSON.stringify(v)}`);
  }
  return `{${parts.join(',')}}`;
}

function encodeJsonValue(spec: FieldSpec<unknown> | KSerializer<unknown>, v: unknown): string {
  if (v === null || v === undefined) return 'null';
  if (spec instanceof KSerializerImpl) return encodeObject(spec, v as Record<string, unknown>);
  switch (spec.kind) {
    case 'double':
    case 'float':
      return doubleToString(v as number);
    case 'list':
      return `[${(v as unknown[]).map((e) => encodeJsonValue(nn(spec.element), e)).join(',')}]`;
    case 'object':
      return encodeObject(spec.element as KSerializer<unknown>, v as Record<string, unknown>);
    case 'map':
      return `{${Object.entries(v as Record<string, unknown>)
        .map(([k, e]) => `${JSON.stringify(k)}:${encodeJsonValue(nn(spec.element), e)}`)
        .join(',')}}`;
    default:
      return JSON.stringify(v);
  }
}
