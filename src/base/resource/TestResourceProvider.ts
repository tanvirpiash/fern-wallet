import type { StringResId } from '@ivy/android/content/Context';
import { jFormat } from '@ivy/java/text';
import { IllegalStateException } from '@ivy/kotlin/Kotlin';
import type { ResourceProvider } from './ResourceProvider';

// TODO: Add unit tests for this class
export class TestResourceProvider implements ResourceProvider {
  private readonly strings = new Map<StringResId, string>();

  putString(resId: StringResId, value: string): void {
    this.strings.set(resId, value);
  }

  getString(resId: StringResId, ...args: unknown[]): string {
    if (args.length === 0) {
      return this.strings.get(resId) ?? this.stringNotFoundError(resId);
    }
    // TODO: this function might not work, add unit tests to verify correctness
    const it = this.strings.get(resId);
    return (it != null ? jFormat(it, ...args) : null) ?? this.stringNotFoundError(resId);
  }

  private stringNotFoundError(resId: StringResId): never {
    throw new TestStringNotFoundException(resId);
  }
}

export class TestStringNotFoundException extends IllegalStateException {
  constructor(readonly stringRes: StringResId) {
    super(`TestResourceProvider(): String not found for resId=${stringRes}`);
    this.name = 'TestStringNotFoundException';
  }
}
