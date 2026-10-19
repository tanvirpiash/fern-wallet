export type OpResult<T> = OpResult.Loading | OpResult.Success<T> | OpResult.Failure;

export namespace OpResult {
  export interface Loading {
    readonly _tag: 'Loading';
  }

  export const Loading: Loading = { _tag: 'Loading' };

  export interface Success<T> {
    readonly _tag: 'Success';
    readonly data: T;
  }

  export function Success<T>(p: Omit<Success<T>, '_tag'>): Success<T> {
    return { _tag: 'Success', ...p };
  }

  export interface Failure {
    readonly _tag: 'Failure';
    readonly exception: Error;
  }

  export function Failure(p: Omit<Failure, '_tag'>): Failure {
    return { _tag: 'Failure', ...p };
  }

  // companion object
  export function success<T>(data: T): Success<T> {
    return Success({ data: data });
  }

  export function loading(): Loading {
    return Loading;
  }

  export function failure(e: Error): Failure {
    return Failure({ exception: e });
  }

  export function faliure(errMsg: string): Failure {
    return Failure({ exception: new Error(errMsg) });
  }
}

/**
 * Kotlin member `OpResult.Failure.error()`.
 * NOTE(port): a JS `Error` without a message has `''` (Kotlin: `null`), so empty messages fall through too.
 */
export function error(self: OpResult.Failure): string {
  const cause = (self.exception as { cause?: unknown }).cause;
  const causeMessage = cause instanceof Error ? cause.message : null;
  return self.exception.message || causeMessage || 'unknown';
}
