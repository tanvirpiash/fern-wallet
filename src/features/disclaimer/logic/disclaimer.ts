/**
 * The user agreement shown before first use (Kotlin `DisclaimerViewModel`): every statement must be checked before
 * "I accept and agree"; accepting stores the flag and the root layout's guard (`useAppGate`) leaves the screen.
 */
import { DISCLAIMER_ACCEPTED } from '@fern/core/appGate';
import { appDataStore } from '@fern/core/storage/jsonStore';

/** LEGAL text - do NOT extract or translate (Kotlin `DisclaimerViewModel.LegalCheckboxes`). */
export const LEGAL_STATEMENTS: readonly string[] = [
  "I recognize this app is open-source and provided 'as-is' " +
    'with no warranties, explicit or implied. ' +
    'I fully accept all risks of errors, defects, or failures, ' +
    'using the app solely at my own risk.',
  'I understand there is no warranty for the accuracy, ' +
    'reliability, or completeness of my data. ' +
    'Manual data backup is my responsibility, and I agree to not hold ' +
    'the app liable for any data loss.',
  'I hereby release the app developers, contributors, ' +
    'and distributing company from any liability for ' +
    'claims, damages, legal fees, or losses, including those resulting ' +
    'from security breaches or data inaccuracies.',
  'I am aware and accept that the app may display misleading information ' +
    'or contain inaccuracies. ' +
    'I assume full responsibility for verifying the integrity ' +
    'of financial data and calculations before making ' +
    'any decisions based on app data.',
];

/** Same data store key as the Kotlin app's `LocalLegalDataSource`. */
export function acceptDisclaimer(): void {
  appDataStore.update({ [DISCLAIMER_ACCEPTED]: true });
}
