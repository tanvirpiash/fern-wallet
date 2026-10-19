/** @Immutable */
export interface RateUi {
  readonly from: string;
  readonly to: string;
  readonly rate: number;
}

export function RateUi(p: RateUi): RateUi {
  return p;
}
