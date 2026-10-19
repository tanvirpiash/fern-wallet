import * as Effect from 'effect/Effect';
import { describe, expect, it, vi } from 'vitest';
import type { Context } from '@ivy/android/content/Context';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import { Json } from '@ivy/base/di/KotlinxSerializationModule';
import type { SharedPrefs } from '@ivy/base/legacy/SharedPrefs';
import { DataObserver } from '@ivy/data/DataObserver';
import { BackupDataUseCase } from '@ivy/data/backup/BackupDataUseCase';
import { FakeAccountDao } from '@ivy/data/db/dao/fake/FakeAccountDao';
import { FakeBudgetDao } from '@ivy/data/db/dao/fake/FakeBudgetDao';
import { FakeCategoryDao } from '@ivy/data/db/dao/fake/FakeCategoryDao';
import { FakeLoanDao } from '@ivy/data/db/dao/fake/FakeLoanDao';
import { FakeLoanRecordDao } from '@ivy/data/db/dao/fake/FakeLoanRecordDao';
import { FakePlannedPaymentDao } from '@ivy/data/db/dao/fake/FakePlannedPaymentDao';
import { FakeSettingsDao } from '@ivy/data/db/dao/fake/FakeSettingsDao';
import { FakeTagAssociationDao } from '@ivy/data/db/dao/fake/FakeTagAssociationDao';
import { FakeTagDao } from '@ivy/data/db/dao/fake/FakeTagDao';
import { FakeTransactionDao } from '@ivy/data/db/dao/fake/FakeTransactionDao';
import type { FileSystem } from '@ivy/data/file/FileSystem';
import { AccountRepository } from '@ivy/data/repository/AccountRepository';
import { CurrencyRepository } from '@ivy/data/repository/CurrencyRepository';
import { fakeRepositoryMemoFactory } from '@ivy/data/repository/fake/FakeRepositoryMemo';
import { AccountMapper } from '@ivy/data/repository/mapper/AccountMapper';
import { testResource } from '@ivy/data/TestResourceUtil';

describe('BackupDataUseCaseTest', () => {
  function newBackupDataUseCase({
    accountDao = new FakeAccountDao(),
    categoryDao = new FakeCategoryDao(),
    transactionDao = new FakeTransactionDao(),
    plannedPaymentDao = new FakePlannedPaymentDao(),
    budgetDao = new FakeBudgetDao(),
    settingsDao = new FakeSettingsDao(),
    loanDao = new FakeLoanDao(),
    loanRecordDao = new FakeLoanRecordDao(),
    tagDao = new FakeTagDao(),
    tagAssociationDao = new FakeTagAssociationDao(),
  }: {
    accountDao?: FakeAccountDao;
    categoryDao?: FakeCategoryDao;
    transactionDao?: FakeTransactionDao;
    plannedPaymentDao?: FakePlannedPaymentDao;
    budgetDao?: FakeBudgetDao;
    settingsDao?: FakeSettingsDao;
    loanDao?: FakeLoanDao;
    loanRecordDao?: FakeLoanRecordDao;
    tagDao?: FakeTagDao;
    tagAssociationDao?: FakeTagAssociationDao;
  } = {}): BackupDataUseCase {
    const accountMapper = new AccountMapper(
      new CurrencyRepository(
        /* settingsDao = */ settingsDao,
        /* writeSettingsDao = */ settingsDao,
        /* dispatchersProvider = */ TestDispatchersProvider,
      ),
    );
    // mockk(relaxed = true): relaxed mocks return defaults (`false` for Boolean) and do nothing on calls.
    const context = {} as Context;
    const sharedPrefs = { getBoolean: vi.fn(() => false), putBoolean: vi.fn() } as unknown as SharedPrefs;
    const fileSystem = {} as FileSystem;
    return new BackupDataUseCase(
      /* accountDao = */ accountDao,
      /* budgetDao = */ budgetDao,
      /* categoryDao = */ categoryDao,
      /* loanRecordDao = */ loanRecordDao,
      /* loanDao = */ loanDao,
      /* plannedPaymentRuleDao = */ plannedPaymentDao,
      /* settingsDao = */ settingsDao,
      /* transactionDao = */ transactionDao,
      /* transactionWriter = */ transactionDao,
      /* sharedPrefs = */ sharedPrefs,
      /* accountRepository = */ new AccountRepository(
        /* mapper = */ accountMapper,
        /* accountDao = */ accountDao,
        /* writeAccountDao = */ accountDao,
        /* dispatchersProvider = */ TestDispatchersProvider,
        /* memoFactory = */ fakeRepositoryMemoFactory(),
      ),
      /* accountMapper = */ accountMapper,
      /* categoryWriter = */ categoryDao,
      /* settingsWriter = */ settingsDao,
      /* budgetWriter = */ budgetDao,
      /* loanWriter = */ loanDao,
      /* loanRecordWriter = */ loanRecordDao,
      /* plannedPaymentRuleWriter = */ plannedPaymentDao,
      /* context = */ context,
      // KotlinxSerializationModule.provideJson()
      /* json = */ new Json(/* ignoreUnknownKeys = */ true, /* isLenient = */ true),
      /* dispatchersProvider = */ TestDispatchersProvider,
      /* fileSystem = */ fileSystem,
      /* dataObserver = */ new DataObserver(),
      /* tagsReader = */ tagDao,
      /* tagAssociationReader = */ tagAssociationDao,
      /* tagsWriter = */ tagDao,
      /* tagAssociationWriter = */ tagAssociationDao,
    );
  }

  async function backupTestCase(backupVersion: string): Promise<void> {
    // given
    const originalBackupUseCase = newBackupDataUseCase();
    const backupJsonData = testResource(`backups/${backupVersion}.json`).readText('UTF-16');

    // when
    const importedDataRes = await Effect.runPromise(
      originalBackupUseCase.importJson(backupJsonData, /* onProgress = */ () => Effect.void),
    );

    // then
    expect(importedDataRes.accountsImported).toBeGreaterThan(0);
    expect(importedDataRes.transactionsImported).toBeGreaterThan(0);
    expect(importedDataRes.categoriesImported).toBeGreaterThan(0);
    expect(importedDataRes.failedRows.length).toBe(0);

    // Also - exporting and re-importing the data should work
    // given
    const exportedJson = await Effect.runPromise(originalBackupUseCase.generateJsonBackup());

    // when
    const freshBackupUseCase = newBackupDataUseCase();
    const reImportedDataRes = await Effect.runPromise(
      freshBackupUseCase.importJson(exportedJson, /* onProgress = */ () => Effect.void),
    );
    // then
    expect(reImportedDataRes).toEqual(importedDataRes);

    // Finally, exporting again should yield the same result
    expect(await Effect.runPromise(freshBackupUseCase.generateJsonBackup())).toBe(exportedJson);
  }

  it('backup compatibility with 450 (150)', async () => {
    await backupTestCase('450-150');
  });
});
