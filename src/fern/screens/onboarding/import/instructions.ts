/**
 * Per-app import instructions, ported from Kotlin `feature/import-data/.../csvimport/flow/instructions/*` and
 * `ImportSteps.kt` (texts, step numbers, help links). Pure data: the screen renders it.
 * Strings are resolved when called (render time), so the active locale applies.
 */
import { stringResource } from '@ivy/compose/resources';
import { ImportType } from '@ivy/legacy/domain/deprecated/logic/csv/model/ImportType';
import { R } from '@ivy/R';

export interface InstructionLink {
  readonly kind: 'video' | 'article' | 'converter';
  /** caption above the label (converter: "Online CSV converter FREE") */
  readonly caption: string;
  readonly label: string;
  readonly url: string;
}

export type InstructionStep =
  | {
      readonly kind: 'text';
      readonly number: number;
      readonly title: string;
      readonly description?: string;
      readonly links?: readonly InstructionLink[];
    }
  | {
      /** Kotlin `UploadFileStep` */
      readonly kind: 'upload';
      readonly number: number;
      readonly title: string;
      readonly button: string;
    };

/** Kotlin `VideoArticleRow(videoUrl, articleUrl)` */
function videoArticle(videoUrl: string | null, articleUrl: string | null): InstructionLink[] {
  const howTo = stringResource(R.string.how_to);
  const out: InstructionLink[] = [];
  if (videoUrl != null)
    out.push({ kind: 'video', caption: howTo, label: stringResource(R.string.video), url: videoUrl });
  if (articleUrl != null) {
    out.push({ kind: 'article', caption: howTo, label: stringResource(R.string.article), url: articleUrl });
  }
  return out;
}

/** Kotlin `UploadFileStep(stepNumber, text = R.string.upload_csv_file, btnTitle = text)` */
function upload(number: number, title?: string, button?: string): InstructionStep {
  const text = title ?? stringResource(R.string.upload_csv_file);
  return { kind: 'upload', number, title: text, button: button ?? text };
}

/** Kotlin `DefaultImportSteps(videoUrl, articleUrl)` */
function defaultSteps(videoUrl: string | null = null, articleUrl: string | null = null): InstructionStep[] {
  return [
    {
      kind: 'text',
      number: 1,
      title: stringResource(R.string.export_csv_file),
      links: videoArticle(videoUrl, articleUrl),
    },
    upload(2),
  ];
}

const ZAMZAR_XLS_TO_CSV = 'https://www.zamzar.com/converters/document/xls-to-csv/';

/** Kotlin `ImportType.ImportSteps(onUploadClick)` */
export function importInstructions(type: ImportType): InstructionStep[] {
  switch (type) {
    case ImportType.IVY:
      // IvyWalletSteps
      return [
        {
          kind: 'text',
          number: 1,
          title: stringResource(R.string.export_data),
          description: 'Settings > "Backup Data" (do NOT use "Export to CSV"!)',
        },
        upload(2, 'Upload Backup (ZIP/CSV/JSON) file', 'Upload Backup file'),
      ];
    case ImportType.MONEY_MANAGER:
      // MoneyManagerPraseSteps
      return [
        { kind: 'text', number: 1, title: stringResource(R.string.export_excel_file) },
        {
          kind: 'text',
          number: 2,
          title: stringResource(R.string.convert_xls_to_csv),
          description: stringResource(R.string.convert_xls_to_csv_description),
          links: [
            {
              kind: 'converter',
              caption: stringResource(R.string.online_csv_converter_free),
              label: ZAMZAR_XLS_TO_CSV,
              url: ZAMZAR_XLS_TO_CSV,
            },
          ],
        },
        upload(3),
      ];
    case ImportType.WALLET_BY_BUDGET_BAKERS:
      // WalletByBudgetBakersSteps
      return defaultSteps(
        null,
        'https://support.budgetbakers.com/hc/en-us/articles/209753325-How-to-EXPORT-transactions-from-Wallet',
      );
    case ImportType.SPENDEE:
      // SpendeeSteps
      return [
        {
          kind: 'text',
          number: 1,
          title: stringResource(R.string.export_csv_file),
          links: videoArticle(null, 'https://help.spendee.com/article/137-export-transactions'),
        },
        { kind: 'text', number: 2, title: stringResource(R.string.check_email_spam) },
        {
          kind: 'text',
          number: 3,
          title: stringResource(R.string.download_email_file),
          description: stringResource(R.string.download_email_file_description),
        },
        upload(4),
      ];
    case ImportType.MONEFY:
      // MonefySteps
      return [
        {
          kind: 'text',
          number: 1,
          title: stringResource(R.string.export_to_file),
          description: stringResource(R.string.export_to_file_description),
        },
        upload(2),
      ];
    case ImportType.ONE_MONEY: // OneMoneySteps
    case ImportType.BLUE_COINS: // DefaultImportSteps
    case ImportType.KTW_MONEY_MANAGER: // KTWMoneyManagerSteps
      return defaultSteps();
    case ImportType.FORTUNE_CITY:
      // FortuneCitySteps
      return defaultSteps(
        null,
        'https://fourdesire.helpshift.com/hc/en/5-fortune-city/faq/242-can-i-export-my-fortune-city-records/',
      );
    case ImportType.FINANCISTO:
      // FinancistoSteps
      return [
        {
          kind: 'text',
          number: 1,
          title: stringResource(R.string.export_csv_file_standard),
          description: stringResource(R.string.export_csv_file_standard_description),
        },
        upload(2),
      ];
  }
  return defaultSteps();
}
