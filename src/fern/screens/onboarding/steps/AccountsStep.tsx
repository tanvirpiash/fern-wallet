// UI: Fresh UI (Fern). Kotlin `OnboardingAccounts`: created accounts (tap → edit), suggestions (tap → create it,
// filtered by name), "Add new" (→ create sheet), Next when there are accounts, Skip when there are none.
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { AccountEditSheet, AccountRow } from '@ivy/fern/components';
import { Button, Card, Divider, FText, Icons, Screen, SectionHeader, useFern } from '@ivy/fern/ui';
import type { ImmutableList } from '@ivy/kotlin/collections';
import type { AccountBalance } from '@ivy/legacy/data/model/AccountBalance';
import type { Account } from '@ivy/legacy/datamodel/Account';
import { toLowerCaseLocal } from '@ivy/legacy/utils/UtilExt';
import { R } from '@ivy/R';
import type { CreateAccountData } from '@ivy/wallet/domain/deprecated/logic/model/CreateAccountData';
import { FlowTopBar, StepHeading, SuggestionChips } from '../shared/components';

interface AccountSheetData {
  readonly account: Account | null;
  readonly balance: number;
  readonly autoFocus: boolean;
}

/** Kotlin UI filter: hide suggestions whose name matches an existing account (case-insensitive). */
export function visibleAccountSuggestions(
  suggestions: readonly CreateAccountData[],
  accounts: readonly AccountBalance[],
): CreateAccountData[] {
  const names = accounts.map((it) => toLowerCaseLocal(it.account.name));
  return suggestions.filter((s) => !names.includes(toLowerCaseLocal(s.name)));
}

export function AccountsStep({
  baseCurrency,
  accounts,
  suggestions,
  onBack,
  onCreateAccount,
  onEditAccount,
  onDone,
  onSkip,
}: {
  baseCurrency: string;
  accounts: ImmutableList<AccountBalance>;
  suggestions: ImmutableList<CreateAccountData>;
  onBack: () => void;
  onCreateAccount: (data: CreateAccountData) => void;
  onEditAccount: (account: Account, newBalance: number) => void;
  onDone: () => void;
  onSkip: () => void;
}): ReactNode {
  const { space } = useFern();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheet, setSheet] = useState<AccountSheetData>({ account: null, balance: 0, autoFocus: true });
  const open = (data: AccountSheetData): void => {
    setSheet(data);
    setSheetOpen(true);
  };

  const visible = visibleAccountSuggestions(suggestions, accounts);
  const empty = accounts.length === 0;

  return (
    <>
      <Screen
        scroll
        topBar={<FlowTopBar onBack={onBack} hasSkip={empty} onSkip={onSkip} step={3} />}
        footer={
          empty ? undefined : (
            <Button
              label={stringResource(R.string.next)}
              iconRight={Icons.ArrowRight}
              onPress={onDone}
              size="l"
              fullWidth
            />
          )
        }
      >
        <StepHeading
          title={stringResource(R.string.add_accounts)}
          lead={
            empty
              ? 'Where do you keep your money? Add your cash, bank cards and savings.'
              : 'Tap an account to change its name, color, currency or balance.'
          }
        />

        {!empty && (
          <Card padding={0} style={{ marginTop: space.xxl }}>
            {accounts.map((ab, i) => (
              <View key={ab.account.id}>
                {i > 0 && <Divider inset={space.l + 44 + space.m} />}
                <AccountRow
                  account={ab.account}
                  balance={ab.balance}
                  baseCurrency={baseCurrency}
                  onPress={() => open({ account: ab.account, balance: ab.balance, autoFocus: false })}
                />
              </View>
            ))}
          </Card>
        )}

        <SectionHeader title={stringResource(R.string.suggestions)} style={{ marginTop: space.l }} />
        <FText variant="caption" color="textMuted" style={{ marginBottom: space.m }}>
          Tap a suggestion to add it.
        </FText>
        <SuggestionChips
          suggestions={visible.map((s, i) => ({ key: String(i), name: s.name, color: s.color.toArgb() }))}
          onAdd={(key) => {
            const s = visible[Number(key)];
            if (s) onCreateAccount(s);
          }}
          onAddNew={() => open({ account: null, balance: 0, autoFocus: true })}
        />
      </Screen>

      <AccountEditSheet
        visible={sheetOpen}
        onDismiss={() => setSheetOpen(false)}
        account={sheet.account}
        baseCurrency={baseCurrency}
        balance={sheet.balance}
        autoFocus={sheet.autoFocus}
        onCreate={onCreateAccount}
        onEdit={onEditAccount}
      />
    </>
  );
}
