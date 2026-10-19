import * as Context from 'effect/Context';
import type * as Layer from 'effect/Layer';
import { injectable } from '@ivy/di/Hilt';
import { ImportType } from '@ivy/legacy/domain/deprecated/logic/csv/model/ImportType';

export class CSVNormalizer {
  static readonly Tag = Context.Service<CSVNormalizer>('com.ivy.wallet.domain.deprecated.logic.csv.CSVNormalizer');
  static readonly layer: Layer.Layer<CSVNormalizer> = injectable(
    CSVNormalizer.Tag,
    () => [] as const,
    () => new CSVNormalizer(),
  );

  constructor() {}

  normalize(rawCSV: string, importType: ImportType): string {
    switch (importType) {
      case ImportType.WALLET_BY_BUDGET_BAKERS:
        return this.walletByBudgetBakers(rawCSV);
      default:
        return rawCSV;
    }
  }

  private walletByBudgetBakers(rawCSV: string): string {
    return rawCSV
      .replaceAll(',', ' ')
      .replaceAll(';', ',');
  }
}
