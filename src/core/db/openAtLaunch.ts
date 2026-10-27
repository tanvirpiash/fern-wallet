/**
 * Starts opening the app database while the bundle loads (`index.ts` imports this first): the native open runs while
 * the router and the first screen load. `startApp()` and the background tasks await the same open; a failure is
 * reported (and retried) there.
 */
import { openAppDatabase } from './database';

openAppDatabase().catch(() => undefined);
