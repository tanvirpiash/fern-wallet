import type { Color } from '@ivy/compose/ui/graphics';

export interface CreateAccountData {
  readonly name: string;
  readonly currency: string;
  readonly color: Color;
  readonly icon: string | null;
  readonly balance: number;
  readonly includeBalance: boolean;
}

export function CreateAccountData(
  p: Omit<CreateAccountData, 'includeBalance'> & { includeBalance?: boolean },
): CreateAccountData {
  return { includeBalance: true, ...p };
}
