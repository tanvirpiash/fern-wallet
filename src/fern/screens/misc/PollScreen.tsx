// UI: Fresh UI (Fern). Kotlin `PollScreen()` contract + behaviour (description, single-choice options, Vote with a
// loading state, "Thanks for voting!" after a successful vote, back → BackClick); the layout is new.
// Voting always fails in this build (no Firestore): the VM shows an "Error: …" toast and clears `voteLoading`.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { composable } from '@ivy/compose/runtime';
import { Button, Card, EmptyState, FText, Icons, Radio, Screen, Tappable, TopBar, useFern } from '@ivy/fern/ui';
import { screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { PollUiEvent, type PollUiState } from '@ivy/poll/impl/ui/PollStateEvent';
import { PollViewModel } from '@ivy/poll/impl/ui/PollViewModel';
import { MiscIcons } from './shared';

/** Kotlin `PollScreen()`. */
export const PollScreen = composable(function PollScreen(): ReactNode {
  const viewModel = screenScopedViewModel(PollViewModel);
  const uiState = viewModel.uiState();
  const onEvent = (event: PollUiEvent): void => viewModel.onEvent(event);
  const topBar = <TopBar title="Help us decide" onBack={() => onEvent(PollUiEvent.BackClick)} />;

  if (uiState._tag === 'Voted') {
    return (
      <Screen topBar={topBar}>
        <EmptyState
          icon={Icons.Success}
          title="Thanks for voting!"
          message="Your vote helps decide how Ivy Wallet is maintained."
          action="Go back"
          onAction={() => onEvent(PollUiEvent.BackClick)}
          style={{ flex: 1, justifyContent: 'center' }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      topBar={topBar}
      scroll
      footer={
        <Button
          label="Vote"
          icon={MiscIcons.Vote}
          size="l"
          fullWidth
          disabled={!uiState.voteEnabled}
          loading={uiState.voteLoading}
          onPress={() => onEvent(PollUiEvent.VoteClick)}
        />
      }
    >
      <PollContent uiState={uiState} onEvent={onEvent} />
    </Screen>
  );
});

function PollContent({
  uiState,
  onEvent,
}: {
  uiState: PollUiState.Content;
  onEvent: (event: PollUiEvent) => void;
}): ReactNode {
  const { space } = useFern();
  const { poll } = uiState;
  return (
    <View style={{ gap: space.xxl, paddingTop: space.m }}>
      <FText variant="body" color="textMuted">
        {poll.description}
      </FText>
      <Card padding="s" style={{ gap: space.xs }}>
        <FText variant="h3" style={{ paddingHorizontal: space.s, paddingTop: space.s, paddingBottom: space.s }}>
          {poll.title}
        </FText>
        <View accessibilityRole="radiogroup">
          {poll.options.map((option, index) => (
            <PollOption
              key={index}
              text={option}
              selected={index === uiState.selectedIndex}
              disabled={uiState.voteLoading}
              onPress={() => onEvent(PollUiEvent.SelectOption({ index }))}
            />
          ))}
        </View>
      </Card>
    </View>
  );
}

function PollOption({
  text,
  selected,
  disabled,
  onPress,
}: {
  text: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  return (
    <Tappable
      onPress={onPress}
      disabled={disabled}
      scale={false}
      accessibilityRole="radio"
      accessibilityLabel={text}
      accessibilityState={{ checked: selected }}
      style={{
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.m,
        paddingHorizontal: space.s,
        paddingVertical: space.m,
        borderRadius: radius.m,
        backgroundColor: selected ? colors.primarySoft : 'transparent',
      }}
    >
      <Radio selected={selected} onPress={onPress} label={text} />
      <FText variant="body" color={selected ? 'onPrimarySoft' : 'text'} style={{ flex: 1 }}>
        {text}
      </FText>
    </Tappable>
  );
}
