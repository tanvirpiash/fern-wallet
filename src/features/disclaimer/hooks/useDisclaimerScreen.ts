/** Disclaimer screen state: which statements are checked; agree is enabled once all are. */
import { useState } from 'react';
import { acceptDisclaimer, LEGAL_STATEMENTS } from '../logic/disclaimer';

export interface LegalCheckbox {
  readonly text: string;
  readonly checked: boolean;
}

export function useDisclaimerScreen() {
  const [checked, setChecked] = useState<readonly boolean[]>(() => LEGAL_STATEMENTS.map(() => false));
  return {
    checkboxes: LEGAL_STATEMENTS.map((text, i): LegalCheckbox => ({ text, checked: checked[i] ?? false })),
    agreeEnabled: checked.every(Boolean),
    toggle: (index: number) => setChecked((current) => current.map((c, i) => (i === index ? !c : c))),
    /** The root layout's guard leaves the screen once the flag is stored. */
    accept: acceptDisclaimer,
  };
}
