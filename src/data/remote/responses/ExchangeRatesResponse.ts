import * as Schema from 'effect/Schema';
import { Field, KSerializerImpl, serializable, type FieldSpecs } from '@ivy/kotlinx/serialization';

/** @Serializable @Keep */
export interface ExchangeRatesResponse {
  readonly date: string;
  /** @SerialName("eur") */
  readonly rates: Readonly<Record<string, number>>;
}

/**
 * NOTE(port): `Map<String, Double>` serializer. The runtime's `Field.stringMap()` only supports String values,
 * so this is a minimal KSerializer for a JSON object of numbers (lenient: quoted numbers are accepted).
 */
class StringDoubleMapSerializer extends KSerializerImpl<Record<string, number>> {
  constructor() {
    super({} as FieldSpecs<Record<string, number>>);
    (this as { schema: Schema.Top }).schema = Schema.Record(
      Schema.String,
      Schema.Union([Schema.Number, Schema.NumberFromString]),
    ) as unknown as Schema.Top;
  }

  override revive(json: Record<string, unknown>): Record<string, number> {
    return { ...(json as Record<string, number>) };
  }

  override encode(value: Record<string, number>): Record<string, unknown> {
    return { ...value };
  }
}

export const ExchangeRatesResponse = serializable<ExchangeRatesResponse>({
  date: Field.string(),
  rates: Field.obj<Readonly<Record<string, number>>>(new StringDoubleMapSerializer()).named('eur'),
});
