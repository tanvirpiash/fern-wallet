/**
 * Defines a constant representing the percentage tolerance for approximation checks.
 */
export const PercentageTolerance = 0.0000001; // Represents 0.00001%

/** `java.lang.AssertionError` (what Kotest's `shouldBe` throws), so callers can tell assertion failures apart. */
export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssertionError';
  }
}

/** Kotest `difference shouldBe (0.0 plusOrMinus tolerance)` (ToleranceMatcher: `abs(value - expected) <= tolerance`). */
function isWithinTolerance(difference: number, tolerance: number): boolean {
  return Math.abs(difference - 0.0) <= tolerance;
}

/**
 * Asserts that the numeric value of the receiver [Double] is approximately equal
 * to another [Double], considering a tolerance threshold.
 *
 * The tolerance is dynamically calculated as [PercentageTolerance] of
 * the larger (by magnitude) of the two values being compared.
 * This method is useful for scenarios where floating-point precision
 * might lead to minor discrepancies between
 * theoretically equal values, such as in financial calculations or when dealing
 * with the results of complex numerical operations.
 *
 * Kotlin `a shouldBeApprox b` → `shouldBeApprox(a, b)`.
 *
 * @param other The [Double] to compare the receiver to.
 * @throws AssertionError if the difference between the receiver
 * and [other] exceeds the calculated tolerance.
 */
export function shouldBeApprox(self: number, other: number): void {
  // Calculate tolerance as a percentage of the larger (by absolute value) of the two numbers.
  const tolerance = Math.max(Math.abs(self), Math.abs(other)) * PercentageTolerance;
  // Calculate the absolute difference between the two values.
  const difference = Math.abs(self - other);

  // Assert that the difference is within the calculated tolerance.
  if (!isWithinTolerance(difference, tolerance)) {
    throw new AssertionError(`${self} should be approx ${other}: ${difference} should be equal to 0.0 ± ${tolerance}`);
  }
}

/**
 * Same as [shouldBeApprox] but negated.
 */
export function shouldNotBeApprox(self: number, other: number): void {
  // Calculate tolerance as a percentage of the larger (by absolute value) of the two numbers.
  const tolerance = Math.max(Math.abs(self), Math.abs(other)) * PercentageTolerance;
  // Calculate the absolute difference between the two values.
  const difference = Math.abs(self - other);

  // Assert that the difference is not within the calculated tolerance.
  if (isWithinTolerance(difference, tolerance)) {
    throw new AssertionError(
      `${self} should not be approx ${other}: ${difference} should not be equal to 0.0 ± ${tolerance}`,
    );
  }
}
