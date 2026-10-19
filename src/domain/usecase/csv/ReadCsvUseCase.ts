import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { CSVReaderBuilder, StringReader, type LineValidator, type RowValidator } from '@ivy/com/opencsv';
import { injectable } from '@ivy/di/Hilt';

export class ReadCsvUseCase {
  static readonly Tag = Context.Service<ReadCsvUseCase>('com.ivy.domain.usecase.csv.ReadCsvUseCase');
  static readonly layer: Layer.Layer<ReadCsvUseCase> = injectable(
    ReadCsvUseCase.Tag,
    () => [] as const,
    () => new ReadCsvUseCase(),
  );

  readCsv(csv: string): string[][] {
    const csvReader = new CSVReaderBuilder(new StringReader(csv))
      .withLineValidator({
        isValid(line: string | null): boolean {
          return true;
        },

        validate(line: string | null): void {
          // do nothing
        },
      } satisfies LineValidator)
      .withRowValidator({
        isValid(row: readonly string[] | null): boolean {
          return true;
        },

        validate(row: readonly string[] | null): void {
          // do nothing
        },
      } satisfies RowValidator)
      .build();

    return csvReader.readAll().map((it) => [...it]);
  }
}
