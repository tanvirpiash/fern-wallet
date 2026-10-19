// UI: Fresh UI (Fern). Kotlin `ReleasesScreenImpl()` contract + behaviour (loading / error with "Try again" / release
// cards that open the release page, GitHub link); the layout is new.
import { useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { stringResource } from '@ivy/compose/resources';
import { composable } from '@ivy/compose/runtime';
import {
  Card,
  EmptyState,
  FText,
  Icon,
  IconButton,
  Icons,
  Row,
  Screen,
  Skeleton,
  Tappable,
  TopBar,
  useFern,
} from '@ivy/fern/ui';
import { rootScreen } from '@ivy/legacy/IvyComposeApp';
import { navigation, screenScopedViewModel } from '@ivy/navigation/NavigationRoot';
import { R } from '@ivy/R';
import type { ReleaseInfo } from '@ivy/releases/ReleaseInfo';
import { ReleasesEvent } from '@ivy/releases/ReleasesEvent';
import { ReleasesViewModel } from '@ivy/releases/ReleasesViewModel';
import { MiscIcons } from './shared';

const REPO_URL = 'https://github.com/Ivy-Apps/ivy-wallet';
/** Commits shown before the card collapses the rest behind "Show all". */
const COLLAPSED_COMMITS = 5;

/** Kotlin `ReleasesScreenImpl()`. */
export const ReleasesScreenImpl = composable(function ReleasesScreenImpl(): ReactNode {
  const viewModel = screenScopedViewModel(ReleasesViewModel);
  const uiState = viewModel.uiState();
  const nav = navigation();
  const root = rootScreen();
  const { space } = useFern();

  const topBar = (
    <TopBar
      title={stringResource(R.string.releases)}
      onBack={() => nav.back()}
      actions={
        <IconButton icon={Icons.ExternalLink} label="Open on GitHub" onPress={() => root.openUrlInBrowser(REPO_URL)} />
      }
    />
  );

  switch (uiState._tag) {
    case 'Loading':
      return (
        <Screen topBar={topBar} scroll>
          <View accessibilityLabel={uiState.loadingMessage} style={{ gap: space.m, paddingTop: space.s }}>
            {[0, 1, 2].map((i) => (
              <ReleaseCardSkeleton key={i} />
            ))}
          </View>
        </Screen>
      );
    case 'Error':
      return (
        <Screen topBar={topBar}>
          <EmptyState
            icon={Icons.Error}
            title="Couldn't load releases"
            message={uiState.errorMessage}
            action={stringResource(R.string.try_again)}
            onAction={() => viewModel.onEvent(ReleasesEvent.OnTryAgainClick)}
            style={{ flex: 1, justifyContent: 'center' }}
          />
        </Screen>
      );
    case 'Success':
      return (
        <Screen padded={false} topBar={topBar}>
          <FlatList
            data={uiState.releasesInfo}
            keyExtractor={(it, i) => `${i}:${it.releaseName}`}
            contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.s, paddingBottom: space.xxl }}
            ItemSeparatorComponent={() => <View style={{ height: space.m }} />}
            ListEmptyComponent={<EmptyState icon={MiscIcons.Release} title="No releases yet" />}
            renderItem={({ item, index }) => (
              <ReleaseCard release={item} latest={index === 0} onOpen={() => root.openUrlInBrowser(item.releaseUrl)} />
            )}
          />
        </Screen>
      );
  }
});

function ReleaseCard({
  release,
  latest,
  onOpen,
}: {
  release: ReleaseInfo;
  latest: boolean;
  onOpen: () => void;
}): ReactNode {
  const { colors, radius, space } = useFern();
  const [expanded, setExpanded] = useState(false);
  const commits = release.releaseCommits;
  const collapsible = commits.length > COLLAPSED_COMMITS + 1;
  const shown = collapsible && !expanded ? commits.slice(0, COLLAPSED_COMMITS) : commits;

  return (
    <Card onPress={onOpen} accessibilityLabel={`Release ${release.releaseName}, ${release.releaseDate}`}>
      <Row gap="m" align="flex-start">
        <View style={{ flex: 1, gap: space.xxs }}>
          <Row gap="s">
            <FText variant="h3" numberOfLines={1} style={{ flexShrink: 1 }}>
              {release.releaseName}
            </FText>
            {latest && (
              <View
                style={{
                  backgroundColor: colors.primarySoft,
                  borderRadius: radius.pill,
                  paddingHorizontal: space.s,
                  paddingVertical: space.xxs,
                }}
              >
                <FText variant="caption" color="onPrimarySoft">
                  Latest
                </FText>
              </View>
            )}
          </Row>
          <FText variant="caption" color="textMuted">
            {release.releaseDate}
          </FText>
        </View>
        <Icon icon={Icons.ExternalLink} size={18} color="textSubtle" />
      </Row>

      {commits.length > 0 && (
        <View style={{ marginTop: space.m, gap: space.s }}>
          {shown.map((commit, i) => (
            <Row key={i} gap="s" align="flex-start">
              <View
                style={{
                  width: 5,
                  height: 5,
                  borderRadius: 3,
                  marginTop: 8,
                  backgroundColor: colors.textSubtle,
                }}
              />
              <FText variant="body" color="textMuted" style={{ flex: 1 }}>
                {commit}
              </FText>
            </Row>
          ))}
          {collapsible && (
            <Tappable
              onPress={() => setExpanded(!expanded)}
              scale={false}
              accessibilityLabel={expanded ? 'Show fewer changes' : `Show all ${commits.length} changes`}
              style={{
                alignSelf: 'flex-start',
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.xs,
                minHeight: 48,
                paddingRight: space.s,
              }}
            >
              <FText variant="label" color="primary">
                {expanded ? 'Show less' : `Show all ${commits.length} changes`}
              </FText>
              <Icon icon={expanded ? Icons.ChevronUp : Icons.ChevronDown} size={16} color="primary" />
            </Tappable>
          )}
        </View>
      )}
    </Card>
  );
}

function ReleaseCardSkeleton(): ReactNode {
  const { space } = useFern();
  return (
    <Card style={{ gap: space.m }}>
      <View style={{ gap: space.s }}>
        <Skeleton width="45%" height={18} />
        <Skeleton width="25%" height={12} />
      </View>
      <View style={{ gap: space.s }}>
        <Skeleton width="90%" height={14} />
        <Skeleton width="75%" height={14} />
        <Skeleton width="82%" height={14} />
      </View>
    </Card>
  );
}
