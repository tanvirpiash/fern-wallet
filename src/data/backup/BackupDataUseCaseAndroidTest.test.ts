import fs from 'node:fs';
import path from 'node:path';
import * as Effect from 'effect/Effect';
import { File } from 'expo-file-system';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { appContext } from '@ivy/android/content/Context';
import { Uri } from '@ivy/android/net/Uri';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { DataObserver } from '../DataObserver';
import type { IvyRoomDatabase } from '../db/IvyRoomDatabase';
import { FileSystem } from '../file/FileSystem';
import { AccountRepository } from '../repository/AccountRepository';
import { CurrencyRepository } from '../repository/CurrencyRepository';
import { fakeRepositoryMemoFactory } from '../repository/fake/FakeRepositoryMemo';
import { AccountMapper } from '../repository/mapper/AccountMapper';
import { BackupDataUseCase } from './BackupDataUseCase';
import type { ImportResult } from './ImportResult';
import { closeInMemoryDatabase, inMemoryIvyRoomDatabase } from '../../../test/room/InMemoryRoom';

/** androidTest assets (`shared/data/core/src/androidTest/assets`) */
const ASSETS_DIR = path.resolve(import.meta.dirname, '../../../test/resources/backups/android');

describe('BackupDataUseCaseAndroidTest', () => {
  let db: IvyRoomDatabase;
  let useCase: BackupDataUseCase;

  async function createDb(): Promise<void> {
    // `Room.inMemoryDatabaseBuilder(context, IvyRoomDatabase::class.java).build()`
    db = await inMemoryIvyRoomDatabase();
    const appContext_ = appContext;
    const accountMapper = new AccountMapper(
      /* currencyRepository = */ new CurrencyRepository(
        /* settingsDao = */ db.settingsDao,
        /* writeSettingsDao = */ db.writeSettingsDao,
        /* dispatchersProvider = */ TestDispatchersProvider,
      ),
    );
    useCase = new BackupDataUseCase(
      /* accountDao = */ db.accountDao,
      /* budgetDao = */ db.budgetDao,
      /* categoryDao = */ db.categoryDao,
      /* loanRecordDao = */ db.loanRecordDao,
      /* loanDao = */ db.loanDao,
      /* plannedPaymentRuleDao = */ db.plannedPaymentRuleDao,
      /* settingsDao = */ db.settingsDao,
      /* transactionDao = */ db.transactionDao,
      /* transactionWriter = */ db.writeTransactionDao,
      /* sharedPrefs = */ new SharedPrefs(appContext_),
      /* accountRepository = */ new AccountRepository(
        /* mapper = */ accountMapper,
        /* accountDao = */ db.accountDao,
        /* writeAccountDao = */ db.writeAccountDao,
        /* dispatchersProvider = */ TestDispatchersProvider,
        /* memoFactory = */ fakeRepositoryMemoFactory(),
      ),
      /* accountMapper = */ accountMapper,
      /* categoryWriter = */ db.writeCategoryDao,
      /* settingsWriter = */ db.writeSettingsDao,
      /* budgetWriter = */ db.writeBudgetDao,
      /* loanWriter = */ db.writeLoanDao,
      /* loanRecordWriter = */ db.writeLoanRecordDao,
      /* plannedPaymentRuleWriter = */ db.writePlannedPaymentRuleDao,
      /* context = */ appContext_,
      // KotlinxSerializationModule.provideJson()
      /* json = */ new Json(/* ignoreUnknownKeys = */ true, /* isLenient = */ true),
      /* dispatchersProvider = */ TestDispatchersProvider,
      /* fileSystem = */ new FileSystem(appContext_),
      /* dataObserver = */ new DataObserver(),
      /* tagsReader = */ db.tagDao,
      /* tagAssociationReader = */ db.tagAssociationDao,
      /* tagsWriter = */ db.writeTagDao,
      /* tagAssociationWriter = */ db.writeTagAssociationDao,
    );
  }

  async function closeDb(): Promise<void> {
    closeInMemoryDatabase();
  }

  beforeEach(createDb);
  afterEach(closeDb);

  it('backup450_150', async () => {
    await backupTestCase('450-150');
  });

  async function backupTestCase(version: string): Promise<void> {
    await importBackupZipTestCase(version);
    await importBackupJsonTestCase(version);

    // close and re-open the db to ensure fresh data
    await closeDb();
    await createDb();
    await exportsAndImportsTestCase(version);
  }

  async function importBackupZipTestCase(version: string): Promise<void> {
    // given
    const backupUri = copyTestResourceToInternalStorage(`backups/${version}.zip`);

    // when
    const res = await Effect.runPromise(useCase.importBackupFile(backupUri, () => Effect.void));

    // then
    shouldBeSuccessful(res);
  }

  async function importBackupJsonTestCase(version: string): Promise<void> {
    // given
    const backupUri = copyTestResourceToInternalStorage(`backups/${version}.json`);

    // when
    const res = await Effect.runPromise(useCase.importBackupFile(backupUri, () => Effect.void));

    // then
    shouldBeSuccessful(res);
  }

  async function exportsAndImportsTestCase(version: string): Promise<void> {
    // given
    const backupUri = copyTestResourceToInternalStorage(`backups/${version}.zip`);
    // preload data
    shouldBeSuccessful(await Effect.runPromise(useCase.importBackupFile(backupUri, () => Effect.void)));
    const exportedFileUri = tempAndroidFile('exported', '.zip').uri;

    // then
    await Effect.runPromise(useCase.exportToFile(exportedFileUri));
    const reImportRes = await Effect.runPromise(useCase.importBackupFile(backupUri, () => Effect.void));

    // then
    shouldBeSuccessful(reImportRes);
  }

  function copyTestResourceToInternalStorage(resPath: string): Uri {
    // `context.assets.open(resPath)` — NOTE(port): the androidTest assets are copied to test/resources/backups/android
    const inputStream = fs.readFileSync(path.join(ASSETS_DIR, path.basename(resPath)));
    const outputFile = tempAndroidFile('temp-backup', resPath.split('.').pop() ?? '');
    outputFile.write(new Uint8Array(inputStream));
    return Uri.fromFile(outputFile.uri);
  }

  /** `File.createTempFile(prefix, suffix, context.filesDir)` */
  function tempAndroidFile(prefix: string, suffix: string): File {
    const file = new File(
      appContext.filesDir,
      `${prefix}${Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)}${suffix}`,
    );
    file.create({ intermediates: true });
    return file;
  }

  function shouldBeSuccessful(self: ImportResult): void {
    expect([...self.failedRows]).toEqual([]);
    expect(self.categoriesImported).toBeGreaterThan(0);
    expect(self.accountsImported).toBeGreaterThan(0);
    expect(self.transactionsImported).toBeGreaterThan(0);
  }
});
