/**
 * User actions that fail (a write, a delete, a file step): the error is logged and the user is told, instead of the
 * button simply doing nothing.
 *
 *   onConfirm={() => runAction('delete account', s.delete())}
 *   work().catch(actionFailed('save'))
 */
import { t } from '@fern/core/i18n';
import { showToast } from '@fern/core/toast';

/** A rejection handler for the user action `action`: logs the error and shows "That didn't work". */
export function actionFailed(action: string): (e: unknown) => void {
  return (e) => {
    console.error(`[${action}] failed`, e);
    showToast(t('action_failed'));
  };
}

/** Lets a user action run on its own; a failure is logged and shown (`actionFailed`). */
export function runAction(action: string, work: Promise<unknown>): void {
  work.catch(actionFailed(action));
}
