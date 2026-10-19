// UI: Fresh UI (Fern). Kotlin `DisclaimerScreenImpl()` contract: intro text (the open-source card is removed), the legal
// checkboxes (`OnCheckboxClick(index)`), "I accept and agree" enabled by `agreeButtonEnabled` (`OnAgreeClick`).
// The layout is new. The legal texts come from the VM and are not translated (Kotlin: "do NOT extract or translate").
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { composable } from '@ivy/compose/runtime';
import { DisclaimerViewModel } from '@ivy/disclaimer/DisclaimerViewModel';
import { DisclaimerViewEvent } from '@ivy/disclaimer/DisclaimerViewState';
import { Button, Card, Checkbox, Divider, FText, Icons, Screen, Tappable, TopBar, useFern } from '@ivy/fern/ui';
import { screenScopedViewModel } from '@ivy/navigation/NavigationRoot';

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
      {/* NOTE: Kotlin's OpenSourceCard (→ Ivy GitHub repo) is removed: no Ivy links in Fern (user, 2026-10-19). */}
      <FText variant="bodyStrong" style={{ marginTop: space.s, marginBottom: space.m }}>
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
