import * as EffectContext from 'effect/Context';
import * as Effect from 'effect/Effect';
import type * as Layer from 'effect/Layer';
import { Context } from '@ivy/android/content/Context';
import { injectable } from '@ivy/di/Hilt';
import { Features } from '@ivy/domain/features/Features';
import { DecimalFormat, DecimalFormatSymbols } from '@ivy/java/text';
import { abs } from '@ivy/kotlin/math';
import { DevicePreferences } from '@ivy/ui/time/DevicePreferences';

export const THOUSAND = 1_000;
export const MILLION = 1_000_000;
export const BILLION = 1_000_000_000;

export class FormatMoneyUseCase {
  static readonly Tag = EffectContext.Service<FormatMoneyUseCase>('com.ivy.ui.FormatMoneyUseCase');
  static readonly layer: Layer.Layer<FormatMoneyUseCase> = injectable(
    FormatMoneyUseCase.Tag,
    () => [Features, DevicePreferences, Context] as const,
    (features, devicePreferences, context) => new FormatMoneyUseCase(features, devicePreferences, context),
  );

  private readonly locale;
  private readonly withoutDecimalFormatter;
  private readonly withDecimalFormatter;
  private readonly shortenAmountFormatter;

  constructor(
    private readonly features: Features,
    private readonly devicePreferences: DevicePreferences,
    private readonly context: Context,
  ) {
    this.locale = this.devicePreferences.locale();
    this.withoutDecimalFormatter = new DecimalFormat('###,###', new DecimalFormatSymbols(this.locale));
    this.withDecimalFormatter = new DecimalFormat('###,###.00', new DecimalFormatSymbols(this.locale));
    this.shortenAmountFormatter = new DecimalFormat('###,###.##', new DecimalFormatSymbols(this.locale));
  }

  format(value: number, shortenAmount: boolean): Effect.Effect<string> {
    return Effect.gen({ self: this }, function* () {
      if (abs(value) >= THOUSAND && shortenAmount) {
        let result: string;
        if (abs(value) >= BILLION) {
          result = `${this.shortenAmountFormatter.format(value / BILLION)}b`;
        } else if (abs(value) >= MILLION) {
          result = `${this.shortenAmountFormatter.format(value / MILLION)}m`;
        } else {
          result = `${this.shortenAmountFormatter.format(value / THOUSAND)}k`;
        }
        return result;
      } else {
        const showDecimalPoint = yield* this.features.showDecimalNumber.isEnabled(this.context);

        const formatter = showDecimalPoint ? this.withDecimalFormatter : this.withoutDecimalFormatter;
        return formatter.format(value);
      }
    });
  }
}
