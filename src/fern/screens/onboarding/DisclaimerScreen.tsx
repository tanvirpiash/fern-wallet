// UI: Fresh UI (Fern). Kotlin `DisclaimerScreenImpl()` contract: open-source card (→ repo), intro text, the legal
// checkboxes (`OnCheckboxClick(index)`), "I accept and agree" enabled by `agreeButtonEnabled` (`OnAgreeClick`).
// The layout is new. The legal texts come from the VM and are not translated (Kotlin: "do NOT extract or translate").
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import { DisclaimerViewModel } from '@ivy/disclaimer/DisclaimerViewModel';
import { DisclaimerViewEvent } from '@ivy/disclaimer/DisclaimerViewState';
import { Button, Card, Checkbox, Divider, FText, Icon, Icons, Screen, Tappable, TopBar, useFern } from '@ivy/fern/ui';
import { Constants } from '@ivy/legacy/Constants';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';

/** Kotlin `DisclaimerScreenImpl()`. */
export const DisclaimerScreenImpl = composable(function DisclaimerScreenImpl(): ReactNode {
  const viewModel = screenScopedViewModel(DisclaimerViewModel);
  const viewState = viewModel.uiState();
  const { space } = useFern();
  const onEvent = (event: DisclaimerViewEvent): void => viewModel.onEvent(event);

  const accepted = viewState.checkboxes.filter((it) => it.checked).length;
  const total = viewState.checkboxes.length;

  return (
    <Screen
      scroll
      topBar={<TopBar title="Important user agreement" border />}
      footer={
        <View style={{ gap: space.s }}>
          <FText variant="caption" color="textMuted" align="center">
            {`${accepted} of ${total} accepted`}
          </FText>
          <Button
            label="I accept and agree"
            icon={Icons.Check}
            onPress={() => onEvent(DisclaimerViewEvent.OnAgreeClick)}
            disabled={!viewState.agreeButtonEnabled}
            size="l"
            fullWidth
          />
        </View>
      }
    >
      <OpenSourceCard />

      <FText variant="bodyStrong" style={{ marginTop: space.xxl, marginBottom: space.m }}>
        Please read and agree to the following terms before using the app:
      </FText>

      <Card padding={0}>
        {viewState.checkboxes.map((item, index) => (
          <View key={index}>
            {index > 0 && <Divider inset={space.l} />}
            <Tappable
              onPress={() => onEvent(DisclaimerViewEvent.OnCheckboxClick({ index }))}
              scale={false}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.checked }}
              accessibilityLabel={item.text}
              style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.m, padding: space.l }}
            >
              <View style={{ paddingTop: 1 }}>
                <Checkbox
                  checked={item.checked}
                  onChange={() => onEvent(DisclaimerViewEvent.OnCheckboxClick({ index }))}
                />
              </View>
              <FText variant="body" color={item.checked ? 'text' : 'textMuted'} style={{ flex: 1 }}>
                {item.text}
              </FText>
            </Tappable>
          </View>
        ))}
      </Card>
    </Screen>
  );
});

/** Kotlin `OpenSourceCard`: tap opens the GitHub repo (`IvyWalletGitHubRepoUrl` = `Constants.URL_IVY_WALLET_REPO`). */
function OpenSourceCard(): ReactNode {
  const { colors, radius, space } = useFern();
  const root = rootScreen();
  return (
    <Card
      tone="soft"
      onPress={() => root.openUrlInBrowser(Constants.URL_IVY_WALLET_REPO)}
      accessibilityLabel={stringResource(R.string.ivy_wallet_open_source)}
      style={{ marginTop: space.s }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.m,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon icon={Icons.Code} size={22} color={colors.onPrimary} />
        </View>
        <View style={{ flex: 1, gap: space.xxs }}>
          <FText variant="bodyStrong" color="onPrimarySoft">
            {stringResource(R.string.ivy_wallet_open_source)}
          </FText>
          <FText variant="caption" color="onPrimarySoft" numberOfLines={1}>
            {Constants.URL_IVY_WALLET_REPO.replace(/^https:\/\//, '')}
          </FText>
        </View>
        <Icon icon={Icons.ExternalLink} size={18} color="onPrimarySoft" />
      </View>
    </Card>
  );
}
