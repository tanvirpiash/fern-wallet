import { valueClass } from '@ivy/kotlin/ValueClass';

/** enum class PollId(val id: String) */
export class PollId {
  static readonly PaidIvy = new PollId('PaidIvy', 0, 'paid-ivy');

  private constructor(
    readonly name: string,
    readonly ordinal: number,
    readonly id: string,
  ) {}

  static values(): PollId[] {
    return [PollId.PaidIvy];
  }

  static valueOf(name: string): PollId {
    const v = PollId.values().find((it) => it.name === name);
    if (v === undefined) throw new Error(`IllegalArgumentException: No enum constant PollId.${name}`);
    return v;
  }

  toString(): string {
    return this.name;
  }
}

// @Suppress("DataClassTypedIDs")
export interface Poll {
  readonly id: PollId;
  readonly title: string;
  readonly description: string;
  readonly options: readonly PollOption[];
}

export function Poll(p: Poll): Poll {
  return p;
}

// @Suppress("DataClassTypedIDs")
export interface PollOption {
  readonly id: PollOptionId;
  readonly text: string;
}

export function PollOption(p: PollOption): PollOption {
  return p;
}

/** @JvmInline value class PollOptionId(val value: String) */
export interface PollOptionId {
  readonly value: string;
}

export const PollOptionId = valueClass<PollOptionId, string>('PollOptionId', 'value');
