import * as Effect from 'effect/Effect';
import * as Option from 'effect/Option';
import * as fc from 'fast-check';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { TestDispatchersProvider } from '@ivy/base/TestDispatchersProvider';
import { TestTimeConverter } from '@ivy/base/time/impl/TestTimeConverter';
import type { FileSystem } from '@ivy/data/file/FileSystem';
import type { Account } from '@ivy/data/model/Account';
import type { Category, CategoryId } from '@ivy/data/model/Category';
import { getFromAccount, getToAccount } from '@ivy/data/model/Transaction';
import { account } from '@ivy/data/model/testing/ArbAccount';
import { category } from '@ivy/data/model/testing/ArbCategory';
import { transaction } from '@ivy/data/model/testing/ArbTransaction';
import type { AccountRepository } from '@ivy/data/repository/AccountRepository';
import type { CategoryRepository } from '@ivy/data/repository/CategoryRepository';
import type { TransactionRepository } from '@ivy/data/repository/TransactionRepository';
import { ExportCsvUseCase } from '@ivy/domain/usecase/csv/ExportCsvUseCase';
import { IvyCsvRow } from '@ivy/domain/usecase/csv/IvyCsvRow';
import { ReadCsvUseCase } from '@ivy/domain/usecase/csv/ReadCsvUseCase';
import { mapNotNull } from '@ivy/kotlin/collections';

describe('ExportCsvUseCasePropertyTest', () => {
  // mockk<AccountRepository>() / mockk<CategoryRepository>(relaxed = true) / mockk<TransactionRepository>() /
  // mockk<FileSystem>()
  let accountRepository: { findAll: Mock };
  let categoryRepository: { findAll: Mock };
  let transactionRepository: Record<string, never>;
  let fileSystem: Record<string, never>;
  const timeConverter = new TestTimeConverter();

  let useCase: ExportCsvUseCase;

  beforeEach(() => {
    accountRepository = { findAll: vi.fn() };
    categoryRepository = { findAll: vi.fn(() => Effect.succeed([])) };
    transactionRepository = {};
    fileSystem = {};
    useCase = new ExportCsvUseCase(
      /* accountRepository = */ accountRepository as unknown as AccountRepository,
      /* categoryRepository = */ categoryRepository as unknown as CategoryRepository,
      /* transactionRepository = */ transactionRepository as unknown as TransactionRepository,
      /* dispatchers = */ TestDispatchersProvider,
      /* fileSystem = */ fileSystem as unknown as FileSystem,
      /* timeConverter = */ timeConverter,
    );
  });

  // NOTE(port): `Arb.x().next()` and `Arb.int(indices).bind()` / `.shuffled()` inside `checkAll` draw from
  // fast-check's `fc.gen()`, so the whole property stays reproducible.
  it('property - num of row and columns matches the format', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(transaction()), fc.gen(), async (trns, g) => {
        // given
        const accounts: Account[] = trns
          .flatMap((it) => [getFromAccount(it), getToAccount(it)].filter((x) => x != null))
          .map((it) => g(account, { accountId: Option.some(it) }));
        accountRepository.findAll.mockReturnValue(Effect.succeed(accounts));
        let categories: Category[] = mapNotNull(trns, (it): CategoryId | null => it.category).map((it) =>
          g(category, { categoryId: Option.some(it) }),
        );
        if (categories.length > 0) {
          const dropped = categories.slice(g(fc.integer, { min: 0, max: categories.length - 1 }));
          categories = g(fc.shuffledSubarray, dropped, { minLength: dropped.length, maxLength: dropped.length });
        }
        categoryRepository.findAll.mockReturnValue(Effect.succeed(categories));

        // when
        const csv = await Effect.runPromise(useCase.exportCsv(() => Effect.succeed(trns)));

        // then
        const rows = new ReadCsvUseCase().readCsv(csv);
        expect(rows.length).toBe(trns.length + 1); // +1 for the header
        for (const row of rows) {
          // Matches the expected # of columns
          const hasExpectedNumOfColumns = row.length === IvyCsvRow.Columns.length;
          if (!hasExpectedNumOfColumns) {
            console.log(`(${row.length} cols) [${row.join(', ')}]`);
          }
          expect(hasExpectedNumOfColumns).toBe(true);
        }
      }),
    );
  });
});
