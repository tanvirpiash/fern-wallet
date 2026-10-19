// NOTE(port): there's no Firebase Crashlytics in the Expo app; reports are logged to the console instead.

export function sendToCrashlytics(msg: string): void;
export function sendToCrashlytics(self: Error, clarification?: string | null): void;
export function sendToCrashlytics(selfOrMsg: Error | string, clarification: string | null = null): void {
  if (typeof selfOrMsg === 'string') {
    // fun sendToCrashlytics(msg: String)
    const msg = selfOrMsg;
    sendToCrashlytics(new DeveloperException(msg), msg);
    return;
  }
  // fun Exception.sendToCrashlytics(clarification: String? = null)
  if (clarification != null) {
    logToCrashlytics(`Log: ${clarification}`);
  }
  // NOTE(port): FirebaseCrashlytics.getInstance().recordException(this)
  console.error('[Crashlytics] recordException', selfOrMsg);
}

export function logToCrashlytics(msg: string): void {
  // NOTE(port): FirebaseCrashlytics.getInstance().log(msg)
  console.log(`[Crashlytics] ${msg}`);
}

export class DeveloperException extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = 'DeveloperException';
  }
}
