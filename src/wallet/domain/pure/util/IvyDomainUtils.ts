/** Kotlin `fun Double?.nextOrderNum(): Double` */
export function nextOrderNum(self: number | null): number {
  return self != null ? self + 1 : 0.0;
}
